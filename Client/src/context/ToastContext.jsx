import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const timerMapRef = useRef(new Map());

  const removeToast = useCallback((id) => {
    if (timerMapRef.current.has(id)) {
      clearTimeout(timerMapRef.current.get(id));
      timerMapRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    ({ type = 'info', message, duration }) => {
      if (!message) return;

      const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      
      // Default readable durations as per specification:
      // SUCCESS: 4000ms (4s), WARNING: 5000ms (5s), ERROR: 6000ms (6s), INFO: 4000ms (4s)
      const defaultDurations = {
        success: 4000,
        warning: 5000,
        error: 6000,
        info: 4000,
      };

      const finalDuration = duration ?? defaultDurations[type] ?? 4000;

      const newToast = {
        id,
        type,
        message,
        duration: finalDuration,
        createdAt: Date.now(),
      };

      // Replace existing toast of the same type/message or maintain a clean maximum of 3 recent toasts
      setToasts((prev) => {
        const matching = prev.filter((t) => t.message === message);
        matching.forEach((m) => {
          if (timerMapRef.current.has(m.id)) {
            clearTimeout(timerMapRef.current.get(m.id));
            timerMapRef.current.delete(m.id);
          }
        });
        const filtered = prev.filter((t) => t.message !== message);
        return [...filtered.slice(-2), newToast];
      });

      // Set auto-dismiss timer starting from moment of display
      const timer = setTimeout(() => {
        removeToast(id);
      }, finalDuration);

      timerMapRef.current.set(id, timer);

      return id;
    },
    [removeToast]
  );

  const showSuccess = useCallback((message, duration) => showToast({ type: 'success', message, duration }), [showToast]);
  const showError = useCallback((message, duration) => showToast({ type: 'error', message, duration }), [showToast]);
  const showWarning = useCallback((message, duration) => showToast({ type: 'warning', message, duration }), [showToast]);
  const showInfo = useCallback((message, duration) => showToast({ type: 'info', message, duration }), [showToast]);

  return (
    <ToastContext.Provider value={{ showToast, showSuccess, showError, showWarning, showInfo, removeToast, toasts }}>
      {children}
      {/* Global Toast Container: Positioned at Root Level with z-[9999] above all modal backdrops & dialogs */}
      <div
        className="fixed top-4 right-4 sm:top-6 sm:right-6 z-[9999] pointer-events-none flex flex-col gap-2.5 max-w-[calc(100vw-2rem)] sm:max-w-md w-full sm:w-auto"
        role="region"
        aria-label="Notifications"
      >
        {toasts.map((toast) => {
          const isSuccess = toast.type === 'success';
          const isError = toast.type === 'error';
          const isWarning = toast.type === 'warning';
          const isInfo = toast.type === 'info';

          return (
            <div
              key={toast.id}
              role="alert"
              aria-live="assertive"
              className={`pointer-events-auto flex items-start gap-3 p-4 rounded-xl border shadow-xl backdrop-blur-md transition-all duration-300 transform translate-y-0 animate-in fade-in slide-in-from-top-3 ${
                isSuccess
                  ? 'bg-emerald-50/95 border-emerald-300 text-emerald-950 shadow-emerald-900/10'
                  : isError
                  ? 'bg-rose-50/95 border-rose-300 text-rose-950 shadow-rose-900/10'
                  : isWarning
                  ? 'bg-amber-50/95 border-amber-300 text-amber-950 shadow-amber-900/10'
                  : 'bg-blue-50/95 border-blue-300 text-blue-950 shadow-blue-900/10'
              }`}
            >
              <div className="shrink-0 mt-0.5">
                {isSuccess && <CheckCircle2 className="w-5 h-5 text-emerald-600" />}
                {isError && <AlertCircle className="w-5 h-5 text-rose-600" />}
                {isWarning && <AlertTriangle className="w-5 h-5 text-amber-600" />}
                {isInfo && <Info className="w-5 h-5 text-blue-600" />}
              </div>

              <div className="flex-1 min-w-0 pr-1">
                <div className="text-xs font-bold leading-none mb-1">
                  {isSuccess && 'Operation Successful'}
                  {isError && 'Action Failed'}
                  {isWarning && 'Attention Required'}
                  {isInfo && 'System Notice'}
                </div>
                <div className="text-xs font-medium leading-relaxed break-words text-slate-800">
                  {toast.message}
                </div>
              </div>

              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="shrink-0 p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-black/5 transition-colors cursor-pointer"
                title="Dismiss notification"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    // Fallback safe dummy object if rendered outside ToastProvider
    return {
      showToast: () => {},
      showSuccess: () => {},
      showError: () => {},
      showWarning: () => {},
      showInfo: () => {},
      removeToast: () => {},
      toasts: [],
    };
  }
  return context;
};
