import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: ReactNode;
  className?: string;
}

export function Modal({ open, onClose, title, size = 'md', children, className = '' }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const sizeClass =
    size === 'sm'
      ? 'modal-panel-sm'
      : size === 'lg'
        ? 'modal-panel-lg'
        : size === 'xl'
          ? 'modal-panel-xl'
          : '';

  return (
    <div
      className={`modal-backdrop ${className}`}
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`modal-panel ${sizeClass}`}>
        <div className="modal-header no-print">
          <div className="modal-title">{title}</div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="關閉視窗"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
