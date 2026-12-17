import React from 'react';
import { useApp } from '../../context/AppContext';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

export const Toast: React.FC = () => {
  const { toast } = useApp();

  if (!toast) return null;

  return (
    <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[9999] max-w-[90vw] animate-in fade-in slide-in-from-top-4 duration-200">
      <div
        className={`px-4 py-2.5 rounded-full flex items-center space-x-2 shadow-[0_8px_24px_rgba(15,23,42,0.12)] border text-xs font-semibold backdrop-blur-md ${
          toast.type === 'success'
            ? 'bg-white/95 text-emerald-800 border-emerald-200'
            : toast.type === 'error'
            ? 'bg-white/95 text-rose-700 border-rose-200'
            : 'bg-white/95 text-[#0F172A] border-indigo-200'
        }`}
      >
        {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />}
        {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />}
        {toast.type === 'info' && <Info className="w-4 h-4 text-indigo-500 shrink-0" />}
        <span>{toast.message}</span>
      </div>
    </div>
  );
};
