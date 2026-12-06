import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { getReferrals } from '../../services/authService';
import { TableRow, TableCell } from '../../components/common/Table';

interface Referral { id: string; referrerName: string; referredUserName: string; points: number; status: string; createdAt: string; }

export const Referrals = () => {
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response: any = await getReferrals({ page: 1, limit: 100 });
      if (!response?.success) throw new Error(response?.message || 'Failed to load referrals');
      setReferrals(Array.isArray(response.data) ? response.data : []);
    } catch (e: any) {
      setError(e?.message || 'Failed to load referrals');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold sm:text-2xl">Referral Rewards</h1>
        <Button onClick={() => void load()} disabled={loading}><RefreshCw size={14} className="mr-1.5" />Refresh</Button>
      </div>
      {error && <div className="mb-4 rounded-lg border border-error/30 bg-error/10 p-3 text-sm text-error">{error}</div>}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-sm">
          <thead className="bg-card-secondary"><tr><th className="px-4 py-3 text-left text-text-muted">Referrer</th><th className="px-4 py-3 text-left text-text-muted">Referred User</th><th className="px-4 py-3 text-left text-text-muted">Referral Reward Points</th><th className="px-4 py-3 text-left text-text-muted">Status</th><th className="px-4 py-3 text-left text-text-muted">Date</th></tr></thead>
          <tbody className="divide-y divide-border">
            {loading ? <TableRow><TableCell colSpan={5} className="py-8 text-center text-text-muted">Loading referrals...</TableCell></TableRow> : null}
            {!loading && referrals.length === 0 ? <TableRow><TableCell colSpan={5} className="py-8 text-center text-text-muted">No referrals found</TableCell></TableRow> : null}
            {!loading && referrals.map((r) => (
              <TableRow key={r.id}>
                <TableCell>{r.referrerName}</TableCell>
                <TableCell>{r.referredUserName}</TableCell>
                <TableCell className="text-gold-bright">{r.points}</TableCell>
                <TableCell>{r.status}</TableCell>
                <TableCell>{r.createdAt ? new Date(r.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—'}</TableCell>
              </TableRow>
            ))}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
};

export default Referrals;
