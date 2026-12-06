interface Props { isOpen: boolean; title: string; children: React.ReactNode; onSubmit: () => void; onClose: () => void; }
export const FormModal = ({ isOpen, title, children, onSubmit, onClose }: Props) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4">
      <div className="max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-4 shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold">{title}</h3>
          <button onClick={onClose} className="shrink-0 text-text-muted" aria-label="Close modal">✕</button>
        </div>
        {children}
        <div className="mt-4 flex flex-col-reverse justify-end gap-2 sm:flex-row">
          <button onClick={onClose} className="w-full rounded bg-card-tertiary px-4 py-2 sm:w-auto">Cancel</button>
          <button onClick={onSubmit} className="w-full rounded bg-gold px-4 py-2 text-white sm:w-auto">Save</button>
        </div>
      </div>
    </div>
  );
};
