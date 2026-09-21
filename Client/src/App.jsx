import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { api, tokenStorage } from './services/api';
import { ToastProvider } from './context/ToastContext';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { LoginForm } from './components/LoginForm';
import { StudentPortal } from './components/StudentPortal';
import { DepartmentOfficerPortal } from './components/DepartmentOfficerPortal';
import { RegistrarPortal } from './components/RegistrarPortal';
import { PlatformAdminPortal } from './components/PlatformAdminPortal';
import { PublicVerificationView } from './components/PublicVerificationView';
import { PdfInspectorView } from './components/PdfInspectorView';
import { ProtectedRoute } from './components/ProtectedRoute';
import { RefreshCw, FileQuestion } from 'lucide-react';

function AppLayout({ user, serverStatus, onLogout, children }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 font-sans flex">
      {/* Collapsible Sidebar */}
      <Sidebar
        user={user}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogout={onLogout}
      />

      {/* Main Content Column */}
      <div
        className={`flex-1 flex flex-col min-w-0 min-h-screen transition-all duration-300 ${
          sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-64'
        }`}
      >
        {/* Top Header */}
        <Header
          user={user}
          onLogout={onLogout}
          serverStatus={serverStatus}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        {/* Dynamic Workspace Main Area */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>

        {/* Footer */}
        <footer className="border-t border-slate-200 bg-white py-5 px-4 sm:px-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <img src="/Logo.png" alt="Logo" className="w-4 h-4 object-contain" />
              <span>CertiChain — Blockchain-Based Academic Certificate Verification</span>
            </div>
            <span className="font-mono-crypto text-[11px] text-slate-400">
              Phase 5: Standardized Diploma PDF Issuance (v0.5.0)
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}

function RoleRedirect({ user }) {
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'STUDENT') return <Navigate to="/student" replace />;
  if (user.role === 'DEPARTMENT_OFFICER') return <Navigate to="/department" replace />;
  if (user.role === 'INSTITUTION_ADMIN') return <Navigate to="/registrar" replace />;
  if (user.role === 'PLATFORM_ADMIN') return <Navigate to="/admin" replace />;
  return <Navigate to="/login" replace />;
}

function NotFoundView({ user }) {
  const navigate = useNavigate();
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6 text-center">
      <div className="bg-white rounded-lg border border-slate-200 p-8 max-w-md w-full space-y-4 shadow-xs">
        <FileQuestion className="w-12 h-12 text-slate-400 mx-auto" />
        <h2 className="font-serif-academic text-xl font-bold text-slate-900">
          Page Not Found
        </h2>
        <p className="text-xs text-slate-500">
          The requested route does not exist in the CertiChain workspace.
        </p>
        <button
          onClick={() => navigate('/')}
          className="px-4 py-2 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs cursor-pointer"
        >
          Return to Dashboard
        </button>
      </div>
    </div>
  );
}

function AppRoutes({ user, serverStatus, onLogin, onLogout, authLoading, authError }) {
  const navigate = useNavigate();

  const handleLoginSuccess = async (email, password) => {
    const loggedInUser = await onLogin(email, password);
    if (loggedInUser) {
      if (loggedInUser.role === 'STUDENT') navigate('/student');
      else if (loggedInUser.role === 'DEPARTMENT_OFFICER') navigate('/department');
      else if (loggedInUser.role === 'INSTITUTION_ADMIN') navigate('/registrar');
      else if (loggedInUser.role === 'PLATFORM_ADMIN') navigate('/admin');
      else navigate('/');
    }
  };

  return (
    <Routes>
      {/* Unauthenticated dedicated login page */}
      <Route
        path="/login"
        element={
          user ? (
            <RoleRedirect user={user} />
          ) : (
            <LoginForm onLogin={handleLoginSuccess} loading={authLoading} error={authError} />
          )
        }
      />

      {/* Root path redirects based on role */}
      <Route path="/" element={<RoleRedirect user={user} />} />

      {/* Public Common Verification Tools (Accessible authenticated or unauthenticated) */}
      <Route
        path="/verify"
        element={
          <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
            <PublicVerificationView />
          </AppLayout>
        }
      />

      <Route
        path="/verify/:certificateId"
        element={
          <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
            <PublicVerificationView />
          </AppLayout>
        }
      />

      <Route
        path="/pdf-inspector"
        element={
          <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
            <PdfInspectorView />
          </AppLayout>
        }
      />

      {/* Student Academic Workspace Routes */}
      <Route
        path="/student"
        element={
          <ProtectedRoute user={user} allowedRoles={['STUDENT']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <StudentPortal user={user} currentTab="portfolio" onSelectTab={(tab) => navigate(`/student/${tab === 'portfolio' ? '' : tab}`)} />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/student/portfolio"
        element={
          <ProtectedRoute user={user} allowedRoles={['STUDENT']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <StudentPortal user={user} currentTab="portfolio" onSelectTab={(tab) => navigate(`/student/${tab === 'portfolio' ? '' : tab}`)} />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/student/requests"
        element={
          <ProtectedRoute user={user} allowedRoles={['STUDENT']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <StudentPortal user={user} currentTab="requests" onSelectTab={(tab) => navigate(`/student/${tab === 'portfolio' ? '' : tab}`)} />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/student/corrections"
        element={
          <ProtectedRoute user={user} allowedRoles={['STUDENT']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <StudentPortal user={user} currentTab="corrections" onSelectTab={(tab) => navigate(`/student/${tab === 'portfolio' ? '' : tab}`)} />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      {/* Department Officer Workspace Routes */}
      <Route
        path="/department"
        element={
          <ProtectedRoute user={user} allowedRoles={['DEPARTMENT_OFFICER']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <DepartmentOfficerPortal user={user} currentTab="requests" />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/department/requests"
        element={
          <ProtectedRoute user={user} allowedRoles={['DEPARTMENT_OFFICER']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <DepartmentOfficerPortal user={user} currentTab="requests" />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/department/queue"
        element={
          <ProtectedRoute user={user} allowedRoles={['DEPARTMENT_OFFICER']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <DepartmentOfficerPortal user={user} currentTab="requests" />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/department/corrections"
        element={
          <ProtectedRoute user={user} allowedRoles={['DEPARTMENT_OFFICER']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <DepartmentOfficerPortal user={user} currentTab="corrections" />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/department/students"
        element={
          <ProtectedRoute user={user} allowedRoles={['DEPARTMENT_OFFICER']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <DepartmentOfficerPortal user={user} currentTab="students" />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/department/history"
        element={
          <ProtectedRoute user={user} allowedRoles={['DEPARTMENT_OFFICER']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <DepartmentOfficerPortal user={user} currentTab="requests" />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      {/* Registrar / Institution Admin Workspace Routes */}
      <Route
        path="/registrar"
        element={
          <ProtectedRoute user={user} allowedRoles={['INSTITUTION_ADMIN', 'PLATFORM_ADMIN']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <RegistrarPortal user={user} currentTab="requests" />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/registrar/requests"
        element={
          <ProtectedRoute user={user} allowedRoles={['INSTITUTION_ADMIN', 'PLATFORM_ADMIN']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <RegistrarPortal user={user} currentTab="requests" />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/registrar/registry"
        element={
          <ProtectedRoute user={user} allowedRoles={['INSTITUTION_ADMIN', 'PLATFORM_ADMIN']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <RegistrarPortal user={user} currentTab="requests" />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/registrar/approved"
        element={
          <ProtectedRoute user={user} allowedRoles={['INSTITUTION_ADMIN', 'PLATFORM_ADMIN']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <RegistrarPortal user={user} currentTab="requests" />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/registrar/corrections"
        element={
          <ProtectedRoute user={user} allowedRoles={['INSTITUTION_ADMIN', 'PLATFORM_ADMIN']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <RegistrarPortal user={user} currentTab="corrections" />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/registrar/students"
        element={
          <ProtectedRoute user={user} allowedRoles={['INSTITUTION_ADMIN', 'PLATFORM_ADMIN']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <RegistrarPortal user={user} currentTab="students" />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      {/* Platform Admin Workspace Routes */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute user={user} allowedRoles={['PLATFORM_ADMIN']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <PlatformAdminPortal user={user} currentTab="institutions" />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/institutions"
        element={
          <ProtectedRoute user={user} allowedRoles={['PLATFORM_ADMIN']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <PlatformAdminPortal user={user} currentTab="institutions" />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/users"
        element={
          <ProtectedRoute user={user} allowedRoles={['PLATFORM_ADMIN']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <PlatformAdminPortal user={user} currentTab="users" />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/stats"
        element={
          <ProtectedRoute user={user} allowedRoles={['PLATFORM_ADMIN']}>
            <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
              <PlatformAdminPortal user={user} currentTab="stats" />
            </AppLayout>
          </ProtectedRoute>
        }
      />

      {/* 404 Fallback */}
      <Route
        path="*"
        element={
          <AppLayout user={user} serverStatus={serverStatus} onLogout={onLogout}>
            <NotFoundView user={user} />
          </AppLayout>
        }
      />
    </Routes>
  );
}

function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [serverStatus, setServerStatus] = useState({ status: 'checking...', database: 'checking...' });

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
        return data.user;
      }
    } catch (err) {
      setAuthError(err.message || 'Invalid email or password.');
      throw err;
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    api.logout();
    setUser(null);
    setAuthError(null);
  };

  // Initial session loading state
  if (authLoading && !user && tokenStorage.get()) {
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

  return (
    <ToastProvider>
      <BrowserRouter>
        <AppRoutes
          user={user}
          serverStatus={serverStatus}
          onLogin={handleLogin}
          onLogout={handleLogout}
          authLoading={authLoading}
          authError={authError}
        />
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
