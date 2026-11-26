import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, CheckCircle2, AlertTriangle, Wifi, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  title: string;
  description: string;
  type: 'success' | 'alert' | 'offline' | 'info';
  timestamp: Date;
}

interface InAppToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function InAppToast({ toasts, onDismiss }: InAppToastProps) {
  return (
    <div className="fixed top-20 right-4 left-4 sm:left-auto sm:w-96 z-[9999] pointer-events-none flex flex-col gap-3 font-sans">
      <AnimatePresence>
        {toasts.map((toast) => {
          // Duration auto-dismiss
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, y: -10 }}
              transition={{ type: 'spring', stiffness: 300, damping: 25 }}
              className={`pointer-events-auto w-full bg-white rounded-2xl border p-4 shadow-xl flex items-start gap-3.5 border-slate-200 overflow-hidden relative`}
              id={`toast-item-${toast.id}`}
            >
              {/* Left Color strip tag */}
              <div
                className={`absolute top-0 bottom-0 left-0 w-1.5 ${
                  toast.type === 'success' ? 'bg-emerald-500' :
                  toast.type === 'alert' ? 'bg-amber-500' :
                  toast.type === 'offline' ? 'bg-rose-500' : 'bg-blue-500'
                }`}
              />

              {/* Icon Container with subtle background */}
              <div className={`p-2 rounded-xl shrink-0 ${
                toast.type === 'success' ? 'bg-emerald-50 text-emerald-600' :
                toast.type === 'alert' ? 'bg-amber-50 text-amber-600' :
                toast.type === 'offline' ? 'bg-rose-50 text-rose-600' : 'bg-blue-50 text-blue-600'
              }`}>
                {toast.type === 'success' && <CheckCircle2 className="w-5 h-5" />}
                {toast.type === 'alert' && <AlertTriangle className="w-5 h-5" />}
                {toast.type === 'offline' && <Wifi className="w-5 h-5" />}
                {toast.type === 'info' && <Bell className="w-5 h-5" />}
              </div>

              {/* Content text */}
              <div className="flex-1 space-y-0.5 text-left pr-4">
                <h4 className="text-xs font-black text-slate-800 tracking-tight leading-tight">
                  {toast.title}
                </h4>
                <p className="text-[10.5px] text-slate-500 leading-relaxed font-semibold">
                  {toast.description}
                </p>
                <span className="text-[8.5px] text-slate-400 font-mono font-bold block pt-1">
                  {toast.timestamp.toLocaleTimeString('fr-FR')}
                </span>
              </div>

              {/* Dismiss button */}
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                className="absolute top-3 right-3 p-1 rounded-lg hover:bg-slate-50 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                id={`btn-dismiss-${toast.id}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
