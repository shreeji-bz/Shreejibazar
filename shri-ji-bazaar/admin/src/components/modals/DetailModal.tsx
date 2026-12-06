interface Props { isOpen: boolean; title: string; children: React.ReactNode; onClose: () => void; }
export const DetailModal = ({ isOpen, title, children, onClose }: Props) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4">
      <div className="max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl overflow-auto rounded-2xl border border-border bg-card p-4 shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="min-w-0 break-words text-lg font-bold">{title}</h3>
          <button onClick={onClose} className="shrink-0 text-text-muted" aria-label="Close modal">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
};
