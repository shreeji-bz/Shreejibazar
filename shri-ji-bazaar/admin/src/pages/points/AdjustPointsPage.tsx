import { useState } from 'react';
import { adjustPoints } from '../../services/points.service';

interface PointUser {
  user_id: string;
  userName?: string;
  userMobile?: string;
  referralCode?: string;
  balance: number;
}

interface AdjustPointsPageProps {
  user: PointUser;
  onClose: () => void;
}

export const AdjustPointsPage = ({ user, onClose }: AdjustPointsPageProps) => {
  const [amount, setAmount] = useState('');
  const [direction, setDirection] = useState<'credit' | 'debit'>('credit');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Enter a points amount greater than zero.');
      return;
    }
    if (direction === 'debit' && parsed > Number(user.balance || 0)) {
      setError('The deduction cannot exceed the current referral points balance.');
      return;
    }
    if (!reason.trim()) {
      setError('Add a reason so this adjustment is clear in the points history.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await adjustPoints({ userId: user.user_id, amount: parsed, direction, reason: reason.trim() });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to adjust referral points');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-lg border border-border bg-card-secondary p-4">
        <div className="font-semibold text-text-primary">{user.userName || 'User'}</div>
        <div className="mt-1 text-sm text-text-muted">{user.userMobile || user.user_id}{user.referralCode ? ` · ${user.referralCode}` : ''}</div>
        <div className="mt-3 text-sm text-text-secondary">Current referral points</div>
        <div className="text-2xl font-bold tabular-nums text-text-primary">{Number(user.balance || 0).toLocaleString('en-IN')} points</div>
      </div>

      {error && <div role="alert" className="p-3 border border-error/30 bg-error/10 text-error rounded-lg text-sm">{error}</div>}

      <fieldset>
        <legend className="block text-sm font-medium text-text-secondary mb-2">Adjustment type</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(['credit', 'debit'] as const).map((value) => (
            <label key={value} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-3 text-sm capitalize ${direction === value ? 'border-gold bg-gold/10 text-text-primary' : 'border-border text-text-secondary'}`}>
              <input type="radio" name="direction" value={value} checked={direction === value} onChange={() => setDirection(value)} />
              {value === 'credit' ? 'Add points' : 'Deduct points'}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="points-amount" className="block text-sm text-text-secondary mb-1">Points amount</label>
        <input id="points-amount" type="number" min="1" step="1" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Enter points" className="w-full px-4 py-2.5 bg-card-secondary border border-border rounded-lg text-text-primary text-sm focus:outline-none focus:border-gold" required />
      </div>

      <div>
        <label htmlFor="points-reason" className="block text-sm text-text-secondary mb-1">Reason</label>
        <textarea id="points-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={250} placeholder="Reason recorded in the referral points history" className="w-full px-4 py-2.5 bg-card-secondary border border-border rounded-lg text-text-primary text-sm focus:outline-none focus:border-gold resize-y" required />
      </div>

      <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end pt-1">
        <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2.5 border border-border rounded-lg text-text-secondary text-sm hover:bg-card-secondary disabled:opacity-50">Cancel</button>
        <button type="submit" disabled={saving} className="px-4 py-2.5 bg-gold text-text-primary rounded-lg font-medium text-sm hover:bg-gold-bright disabled:opacity-50">
          {saving ? 'Saving…' : direction === 'credit' ? 'Add referral points' : 'Deduct referral points'}
        </button>
      </div>
    </form>
  );
};
