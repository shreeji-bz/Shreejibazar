interface Props { isOpen: boolean; title: string; children: React.ReactNode; onSubmit: () => void; onClose: () => void; }
export const FormModal = ({ isOpen, title, children, onSubmit, onClose }: Props) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4">
      <div className="max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-4 shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold">{title}</h3>
          <button onClick={onClose} className="text-text-muted">✕</button>
        </div>
        {children}
        <div className="mt-4 flex flex-col-reverse justify-end gap-2 sm:flex-row">
          <button onClick={onClose} className="px-4 py-2 bg-card-tertiary rounded">Cancel</button>
          <button onClick={onSubmit} className="px-4 py-2 bg-gold text-white rounded">Save</button>
        </div>
      </div>
    </div>
  );
};
