import React, { useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  GraduationCap,
  FileText,
  UserCheck,
  Building2,
  ShieldCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  LogOut,
  X,
  Award,
  Layers,
  Users,
  BarChart3,
  UserPlus,
  Sparkles,
  FileCheck2,
} from 'lucide-react';

export const Sidebar = ({
  user,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onLogout,
}) => {
  const location = useLocation();
  const navigate = useNavigate();

  // Mobile drawer background-scroll locking with clean restoration on unmount/close
  useEffect(() => {
    if (mobileOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [mobileOpen]);

  const getNavGroups = () => {
    switch (user?.role) {
      case 'STUDENT':
        return [
          {
            title: 'Academic Workspace',
            items: [
              { path: '/student', exact: true, label: 'Academic Portfolio', icon: GraduationCap },
              { path: '/student/requests', label: 'Certificate Requests', icon: FileText },
              { path: '/student/corrections', label: 'Academic Corrections', icon: Sparkles },
            ],
          },
          {
            title: 'Verification & Tools',
            items: [
              { path: '/verify', label: 'Public Verification', icon: ShieldCheck },
              { path: '/pdf-inspector', label: 'PDF Inspector', icon: Layers },
            ],
          },
        ];
      case 'DEPARTMENT_OFFICER':
        return [
          {
            title: 'Department Workspace',
            items: [
              { path: '/department', exact: true, label: 'Certificate Requests', icon: FileCheck2 },
              { path: '/department/corrections', label: 'Academic Corrections', icon: Sparkles },
              { path: '/department/students', label: 'Student Registry', icon: Users },
            ],
          },
          {
            title: 'Verification & Tools',
            items: [
              { path: '/verify', label: 'Public Verification', icon: ShieldCheck },
              { path: '/pdf-inspector', label: 'PDF Inspector', icon: Layers },
            ],
          },
        ];
      case 'INSTITUTION_ADMIN':
        return [
          {
            title: 'Registrar Workspace',
            items: [
              { path: '/registrar', exact: true, label: 'Certificate Requests', icon: Building2 },
              { path: '/registrar/corrections', label: 'Academic Corrections', icon: Sparkles },
              { path: '/registrar/students', label: 'Student Registry', icon: UserPlus },
            ],
          },
          {
            title: 'Verification & Tools',
            items: [
              { path: '/verify', label: 'Public Verification', icon: Award },
              { path: '/pdf-inspector', label: 'PDF Inspector', icon: Layers },
            ],
          },
        ];
      case 'PLATFORM_ADMIN':
        return [
          {
            title: 'Platform Workspace',
            items: [
              { path: '/admin', exact: true, label: 'Institutions', icon: Building2 },
              { path: '/admin/users', label: 'User Directory & RBAC', icon: Users },
              { path: '/admin/stats', label: 'System Audit & Stats', icon: BarChart3 },
            ],
          },
          {
            title: 'Verification & Tools',
            items: [
              { path: '/verify', label: 'Public Verification', icon: Award },
              { path: '/pdf-inspector', label: 'PDF Inspector', icon: Layers },
            ],
          },
        ];
      default:
        return [
          {
            title: 'Verification & Tools',
            items: [
              { path: '/verify', label: 'Public Verification', icon: ShieldCheck },
              { path: '/pdf-inspector', label: 'PDF Inspector', icon: Layers },
            ],
          },
        ];
    }
  };

  const navGroups = getNavGroups();

  const getRoleLabel = (role) => {
    switch (role) {
      case 'PLATFORM_ADMIN':
        return 'Platform Admin';
      case 'INSTITUTION_ADMIN':
        return 'Registrar / Admin';
      case 'DEPARTMENT_OFFICER':
        return 'Dept Officer';
      case 'STUDENT':
        return 'Student';
      default:
        return role;
    }
  };

  const isLinkActive = (item) => {
    if (item.exact) {
      if (item.path === '/student') {
        return location.pathname === '/student' || location.pathname === '/student/portfolio';
      }
      if (item.path === '/department') {
        return location.pathname === '/department' || location.pathname === '/department/queue' || location.pathname === '/department/requests';
      }
      if (item.path === '/registrar') {
        return location.pathname === '/registrar' || location.pathname === '/registrar/requests' || location.pathname === '/registrar/registry' || location.pathname === '/registrar/approved';
      }
      if (item.path === '/admin') {
        return location.pathname === '/admin' || location.pathname === '/admin/institutions';
      }
      return location.pathname === item.path;
    }
    return location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
  };

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0B192C]/60 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 bg-[#0B192C] text-white flex flex-col justify-between transition-all duration-300 ease-in-out border-r border-slate-800 ${
          mobileOpen ? 'translate-x-0 w-72' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'lg:w-20' : 'lg:w-64'}`}
      >
        {/* Top: Logo & Collapse Controls & Navigation */}
        <div className="flex-1 overflow-y-auto min-h-0">
          <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800/80 sticky top-0 bg-[#0B192C] z-10">
            <div className="flex items-center gap-3 overflow-hidden cursor-pointer" onClick={() => navigate('/')}>
              <img
                src="/Logo.png"
                alt="CertiChain Logo"
                className="w-8 h-8 object-contain shrink-0"
              />
              {(!collapsed || mobileOpen) && (
                <div className="min-w-0">
                  <span className="font-bold text-lg text-white tracking-tight block truncate">
                    CertiChain
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium tracking-wide block truncate">
                    Academic Registry
                  </span>
                </div>
              )}
            </div>

            {/* Mobile close button */}
            <button
              onClick={onCloseMobile}
              className="lg:hidden text-slate-400 hover:text-white p-1 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Desktop collapse toggle button */}
            <button
              onClick={onToggleCollapse}
              className="hidden lg:flex p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
              title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          {/* Navigation Groups */}
          <nav className="p-3 space-y-4">
            {navGroups.map((group, groupIdx) => (
              <div key={groupIdx} className="space-y-1">
                {(!collapsed || mobileOpen) ? (
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {group.title}
                  </div>
                ) : (
                  groupIdx > 0 && <div className="my-2 border-t border-slate-800/80 mx-2" />
                )}

                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isLinkActive(item);
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={() => {
                        if (onCloseMobile) onCloseMobile();
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? 'bg-[#1E3E62] text-white shadow-xs border-l-2 border-amber-400'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                      } ${collapsed && !mobileOpen ? 'justify-center px-0' : ''}`}
                      title={item.label}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-amber-400' : 'text-slate-400'}`} />
                      {(!collapsed || mobileOpen) && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom: Authenticated User Info & Logout */}
        <div className="p-3 border-t border-slate-800/80 space-y-2">
          {user ? (
            <>
              {(!collapsed || mobileOpen) ? (
                <div className="p-2.5 rounded bg-slate-900/60 border border-slate-800/60 text-xs">
                  <div className="font-bold text-white truncate">{user?.fullName || user?.email}</div>
                  <div className="text-[10px] text-amber-300/90 font-semibold mt-0.5">
                    {getRoleLabel(user?.role)}
                  </div>
                </div>
              ) : (
                <div className="flex justify-center" title={`${user?.fullName} (${getRoleLabel(user?.role)})`}>
                  <div className="w-8 h-8 rounded-full bg-[#1E3E62] text-amber-400 font-bold flex items-center justify-center text-xs">
                    {(user?.fullName || 'U').charAt(0).toUpperCase()}
                  </div>
                </div>
              )}

              <button
                onClick={onLogout}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded text-xs font-semibold text-slate-300 hover:bg-rose-950/40 hover:text-rose-300 border border-transparent hover:border-rose-900/40 transition-colors cursor-pointer ${
                  collapsed && !mobileOpen ? 'justify-center px-0' : ''
                }`}
                title="Sign Out"
              >
                <LogOut className="w-4 h-4 text-slate-400 shrink-0" />
                {(!collapsed || mobileOpen) && <span>Sign Out</span>}
              </button>
            </>
          ) : (
            <NavLink
              to="/login"
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded text-xs font-semibold text-amber-300 bg-[#1E3E62] hover:bg-[#2A4D78] transition-colors cursor-pointer ${
                collapsed && !mobileOpen ? 'justify-center px-0' : ''
              }`}
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {(!collapsed || mobileOpen) && <span>Sign In</span>}
            </NavLink>
          )}
        </div>
      </aside>
    </>
  );
};
