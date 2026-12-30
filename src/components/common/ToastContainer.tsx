import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastMessage } from '../../hooks/useToast';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack no-print" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast-item" role="status">
          {t.type === 'error' ? (
            <AlertCircle size={18} className="text-rose" />
          ) : t.type === 'info' ? (
            <Info size={18} className="text-cyan" />
          ) : (
            <CheckCircle2 size={18} className="text-emerald" />
          )}
          <span style={{ flex: 1 }}>{t.text}</span>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            style={{ width: 24, height: 24 }}
            onClick={() => onDismiss(t.id)}
            aria-label="關閉訊息"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
