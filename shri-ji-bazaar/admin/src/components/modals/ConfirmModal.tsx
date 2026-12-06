interface Props { isOpen: boolean; title: string; message: string; onConfirm: () => void; onCancel: () => void; }
export const ConfirmModal = ({ isOpen, title, message, onConfirm, onCancel }: Props) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-4 shadow-2xl sm:p-6">
        <h3 className="text-lg font-bold">{title}</h3>
        <p className="mt-2 text-text-secondary">{message}</p>
        <div className="mt-4 flex flex-col-reverse justify-end gap-2 sm:flex-row">
          <button onClick={onCancel} className="px-4 py-2 bg-card-tertiary rounded">Cancel</button>
          <button onClick={onConfirm} className="px-4 py-2 bg-error text-white rounded">Confirm</button>
        </div>
      </div>
    </div>
  );
};
