import React, { useState, useEffect } from 'react';
import { api, tokenStorage } from './services/api';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { LoginForm } from './components/LoginForm';
import { StudentPortal } from './components/StudentPortal';
import { DepartmentOfficerPortal } from './components/DepartmentOfficerPortal';
import { RegistrarPortal } from './components/RegistrarPortal';
import { PublicVerificationView } from './components/PublicVerificationView';
import { PdfInspectorView } from './components/PdfInspectorView';
import { RefreshCw } from 'lucide-react';

function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [serverStatus, setServerStatus] = useState({ status: 'checking...', database: 'checking...' });

  // Sidebar navigation states
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentTab, setCurrentTab] = useState('');

  // Sync default tab when user changes
  useEffect(() => {
    if (user) {
      if (user.role === 'STUDENT') {
        setCurrentTab('portfolio');
      } else if (user.role === 'DEPARTMENT_OFFICER') {
        setCurrentTab('queue');
      } else if (user.role === 'INSTITUTION_ADMIN' || user.role === 'PLATFORM_ADMIN') {
        setCurrentTab('registry');
      }
    }
  }, [user?.role]);

  // Initial check: Backend health & existing JWT session validation
  useEffect(() => {
    const initApp = async () => {
      try {
        const health = await api.checkHealth();
        setServerStatus(health);
      } catch (err) {
        setServerStatus({ status: 'offline', database: 'unavailable' });
      }

      const existingToken = tokenStorage.get();
      if (existingToken) {
        try {
          const meData = await api.getMe();
          if (meData?.user) {
            setUser(meData.user);
          } else {
            tokenStorage.clear();
          }
        } catch (err) {
          tokenStorage.clear();
        }
      }
      setAuthLoading(false);
    };

    initApp();
  }, []);

  const handleLogin = async (email, password) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const data = await api.login(email, password);
      if (data?.user) {
        setUser(data.user);
      }
    } catch (err) {
      setAuthError(err.message || 'Invalid email or password.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    api.logout();
    setUser(null);
    setAuthError(null);
    setMobileMenuOpen(false);
  };

  // Initial session loading state
  if (authLoading && !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0B192C] text-white">
        <div className="text-center space-y-3">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto text-amber-400" />
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Validating Academic Registry Session...
          </p>
        </div>
      </div>
    );
  }

  // Unauthenticated: Dedicated Full-Screen Login Page (No Header / No Footer Shell)
  if (!user) {
    return <LoginForm onLogin={handleLogin} loading={authLoading} error={authError} />;
  }

  // Authenticated: Institutional Dashboard Workspace Shell with Collapsible Sidebar
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 font-sans flex">
      {/* Collapsible Sidebar */}
      <Sidebar
        user={user}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        currentTab={currentTab}
        onSelectTab={(tabId) => setCurrentTab(tabId)}
        onLogout={handleLogout}
      />

      {/* Main Content Column (Offsets on desktop according to sidebar width) */}
      <div
        className={`flex-1 flex flex-col min-w-0 min-h-screen transition-all duration-300 ${
          sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-64'
        }`}
      >
        {/* Top Header */}
        <Header
          user={user}
          onLogout={handleLogout}
          serverStatus={serverStatus}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        {/* Dynamic Workspace Main Area */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-6 sm:py-8">
          {currentTab === 'verify' ? (
            <PublicVerificationView />
          ) : currentTab === 'inspector' ? (
            <PdfInspectorView />
          ) : (
            <>
              {user.role === 'STUDENT' && (
                <StudentPortal user={user} currentTab={currentTab} onSelectTab={setCurrentTab} />
              )}
              {user.role === 'DEPARTMENT_OFFICER' && (
                <DepartmentOfficerPortal user={user} currentTab={currentTab} onSelectTab={setCurrentTab} />
              )}
              {(user.role === 'INSTITUTION_ADMIN' || user.role === 'PLATFORM_ADMIN') && (
                <RegistrarPortal user={user} currentTab={currentTab} onSelectTab={setCurrentTab} />
              )}
            </>
          )}
        </main>

        {/* Footer */}
        <footer className="border-t border-slate-200 bg-white py-5 px-4 sm:px-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <img src="/Logo.png" alt="Logo" className="w-4 h-4 object-contain" />
              <span>CertiChain — Blockchain-Based Academic Certificate Verification</span>
            </div>
            <span className="font-mono-crypto text-[11px] text-slate-400">
              Phase 4: Request Workflow (v0.4.0)
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default App;