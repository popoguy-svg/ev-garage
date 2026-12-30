import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

interface PhotoLightboxProps {
  open: boolean;
  title: string;
  urls: string[];
  index: number;
  onIndexChange: (next: number) => void;
  onClose: () => void;
}

export function PhotoLightbox({
  open,
  title,
  urls,
  index,
  onIndexChange,
  onClose,
}: PhotoLightboxProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && urls.length > 1) {
        onIndexChange((index - 1 + urls.length) % urls.length);
      }
      if (e.key === 'ArrowRight' && urls.length > 1) {
        onIndexChange((index + 1) % urls.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, index, urls.length, onIndexChange, onClose]);

  if (!open || urls.length === 0) return null;
  const safeIndex = Math.min(Math.max(0, index), urls.length - 1);

  return (
    <div
      className="modal-backdrop no-print"
      style={{ zIndex: 70 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel modal-panel-lg" style={{ gap: 12 }}>
        <div className="modal-header">
          <div className="modal-title truncate">
            <span>{title}</span>
            {urls.length > 1 && (
              <span className="badge badge-neutral tabular-nums">
                {safeIndex + 1} / {urls.length}
              </span>
            )}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="關閉預覽"
          >
            <X size={18} />
          </button>
        </div>
        <div
          style={{
            position: 'relative',
            background: 'var(--bg-input)',
            borderRadius: 'var(--radius-sm)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 220,
            maxHeight: '72vh',
            overflow: 'hidden',
          }}
        >
          <img
            src={urls[safeIndex]}
            alt={title}
            style={{ maxWidth: '100%', maxHeight: '72vh', objectFit: 'contain' }}
          />
          {urls.length > 1 && (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                style={{ position: 'absolute', left: 10, borderRadius: '9999px' }}
                onClick={() => onIndexChange((safeIndex - 1 + urls.length) % urls.length)}
                aria-label="上一張"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                style={{ position: 'absolute', right: 10, borderRadius: '9999px' }}
                onClick={() => onIndexChange((safeIndex + 1) % urls.length)}
                aria-label="下一張"
              >
                <ChevronRight size={18} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
