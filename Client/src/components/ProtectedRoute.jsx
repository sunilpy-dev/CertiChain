import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';

export const ProtectedRoute = ({ user, allowedRoles, children }) => {
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    let defaultPath = '/login';
    if (user.role === 'STUDENT') defaultPath = '/student';
    else if (user.role === 'DEPARTMENT_OFFICER') defaultPath = '/department';
    else if (user.role === 'INSTITUTION_ADMIN') defaultPath = '/registrar';
    else if (user.role === 'PLATFORM_ADMIN') defaultPath = '/admin';

    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="bg-white rounded-lg border border-rose-200 p-8 max-w-md w-full text-center space-y-4 shadow-xs">
          <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="font-serif-academic text-xl font-bold text-slate-900">
            Access Restricted
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Your role (<span className="font-semibold text-slate-900">{user.role}</span>) does not have authorization to view this institutional workspace.
          </p>
          <a
            href={defaultPath}
            className="inline-block px-4 py-2 text-xs font-bold text-white bg-[#0B192C] hover:bg-[#1E3E62] rounded shadow-xs transition-colors"
          >
            Return to Authorized Workspace
          </a>
        </div>
      </div>
    );
  }

  return children;
};
