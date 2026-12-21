import React from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle, X } from 'lucide-react';

export default function ToastContainer({ toasts, onRemoveToast }) {
  if (!toasts || toasts.length === 0) {
    return null;
  }

  const getStyleByType = (type) => {
    switch (type) {
      case 'error':
        return {
          container: 'bg-red-950/95 border-red-500 text-red-50',
          icon: <XCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />,
        };
      case 'warning':
        return {
          container: 'bg-amber-950/95 border-amber-400 text-amber-50',
          icon: <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />,
        };
      case 'success':
        return {
          container: 'bg-navy-900/95 border-brandCyan-400 text-white',
          icon: <CheckCircle2 className="w-5 h-5 text-brandCyan-400 shrink-0 mt-0.5" />,
        };
      default:
        return {
          container: 'bg-navy-900/95 border-brandCyan-500 text-slate-100',
          icon: <Info className="w-5 h-5 text-brandCyan-400 shrink-0 mt-0.5" />,
        };
    }
  };

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-3 max-w-md w-full px-4 pointer-events-none print:hidden"
      aria-live="assertive"
    >
      {toasts.map((toast) => {
        const style = getStyleByType(toast.type);
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 p-4 rounded-xl border-l-4 shadow-2xl backdrop-blur-md transition-all duration-200 ${style.container}`}
          >
            {style.icon}
            <div className="flex-1 text-sm leading-relaxed">
              {toast.title && (
                <p className="font-bold text-base mb-0.5">{toast.title}</p>
              )}
              <p className="opacity-95">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => onRemoveToast(toast.id)}
              className="p-1 rounded-lg hover:bg-white/10 transition-colors text-white/70 hover:text-white"
              title="Fechar alerta"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
