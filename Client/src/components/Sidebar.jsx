import React from 'react';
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
} from 'lucide-react';

export const Sidebar = ({
  user,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  currentTab,
  onSelectTab,
  onLogout,
}) => {
  const getNavGroups = () => {
    switch (user?.role) {
      case 'STUDENT':
        return [
          {
            title: 'Academic Workspace',
            items: [
              { id: 'portfolio', label: 'Academic Portfolio', icon: GraduationCap },
              { id: 'requests', label: 'Certificate Requests', icon: FileText },
            ],
          },
          {
            title: 'Verification & Tools',
            items: [
              { id: 'verify', label: 'Public Verification', icon: ShieldCheck },
              { id: 'inspector', label: 'PDF Inspector', icon: Layers },
            ],
          },
        ];
      case 'DEPARTMENT_OFFICER':
        return [
          {
            title: 'Department Workspace',
            items: [
              { id: 'queue', label: 'Verification Queue', icon: UserCheck },
              { id: 'history', label: 'Review Records', icon: CheckCircle2 },
            ],
          },
          {
            title: 'Verification & Tools',
            items: [
              { id: 'verify', label: 'Public Verification', icon: ShieldCheck },
              { id: 'inspector', label: 'PDF Inspector', icon: Layers },
            ],
          },
        ];
      case 'INSTITUTION_ADMIN':
      case 'PLATFORM_ADMIN':
        return [
          {
            title: 'Registrar Workspace',
            items: [
              { id: 'registry', label: 'Approval Registry', icon: Building2 },
              { id: 'approved', label: 'Approved Candidates', icon: ShieldCheck },
            ],
          },
          {
            title: 'Verification & Tools',
            items: [
              { id: 'verify', label: 'Public Verification', icon: Award },
              { id: 'inspector', label: 'PDF Inspector', icon: Layers },
            ],
          },
        ];
      default:
        return [];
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

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0B192C]/60 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar Container (Desktop fixed + Mobile slide-over drawer) */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 bg-[#0B192C] text-white flex flex-col justify-between transition-all duration-300 ease-in-out border-r border-slate-800 ${
          mobileOpen ? 'translate-x-0 w-72' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'lg:w-20' : 'lg:w-64'}`}
      >
        {/* Top: Logo & Collapse Controls */}
        <div>
          <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800/80">
            <div className="flex items-center gap-3 overflow-hidden">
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
              className="lg:hidden text-slate-400 hover:text-white p-1"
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
                  const active = currentTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        onSelectTab(item.id);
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
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom: Authenticated User Info & Logout */}
        <div className="p-3 border-t border-slate-800/80 space-y-2">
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
        </div>
      </aside>
    </>
  );
};
