import { useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { get } from '../../services/api';
import { AdjustPointsPage } from './AdjustPointsPage';

interface PointEntry {
  user_id: string;
  userName?: string;
  userMobile?: string;
  referralCode?: string;
  balance: number;
}

interface PointsResponse {
  success: boolean;
  data: PointEntry[];
}

export const PointsPage = () => {
  const [data, setData] = useState<PointEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<PointEntry | null>(null);

  const loadPoints = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await get<PointsResponse>('/v1/admin/points');
      if (result.success) {
        setData(result.data);
      } else {
        setError('Failed to load points data');
      }
    } catch (e: any) {
      setError(e.message || 'Failed to load points');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPoints();
  }, []);

  const handleAdjust = (entry: PointEntry) => {
    setSelectedUser(entry);
  };

  const handleCloseAdjust = () => {
    setSelectedUser(null);
    void loadPoints();
  };

  const filteredPoints = data.filter((entry) =>
    [entry.user_id, entry.userName, entry.userMobile, entry.referralCode]
      .some((value) => value?.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="min-h-screen bg-background">
      <div className="p-4 sm:p-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-text-primary">Points Management</h1>
          <button
            onClick={loadPoints}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-text-secondary hover:bg-card-secondary disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 border border-error/30 bg-error/10 text-error rounded-xl text-sm">
            {error}
          </div>
        )}

        <div className="bg-card border border-border rounded-xl p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
            <div className="relative w-full sm:max-w-md">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, mobile, referral code, or user ID..."
                className="w-full pl-9 pr-4 py-2 border border-border bg-card-secondary rounded-lg text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-gold"
              />
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-8 h-8 border-2 border-border border-t-gold rounded-full animate-spin" />
              <span className="ml-3 text-text-muted">Loading points...</span>
            </div>
          ) : filteredPoints.length === 0 ? (
            <div className="text-center py-16 text-text-muted">
              {search ? 'No users match your search' : 'No points data found'}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg">
              <table className="w-full min-w-[680px] text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="px-4 py-3 text-left text-text-muted font-medium">Referrer</th>
                    <th className="px-4 py-3 text-left text-text-muted font-medium">Referral Code</th>
                    <th className="px-4 py-3 text-left text-text-muted font-medium">Referral Points Balance</th>
                    <th className="px-4 py-3 text-left text-text-muted font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredPoints.map((entry) => (
                    <tr key={entry.user_id} className="hover:bg-card-secondary">
                      <td className="px-4 py-3 font-medium text-text-primary">
                        <div>{entry.userName || 'User'}</div>
                        <div className="text-xs text-text-muted">{entry.userMobile || entry.user_id}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-text-secondary">{entry.referralCode || '—'}</td>
                      <td className="px-4 py-3 text-text-primary font-semibold tabular-nums">
                        {Number(entry.balance || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => handleAdjust(entry)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-gold text-text-primary text-xs font-medium rounded-lg hover:bg-gold-bright transition-colors"
                        >
                          Adjust Referral Points
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!loading && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm text-text-muted">
              <span>
                Showing {filteredPoints.length} of {data.length} users
              </span>
            </div>
          )}
        </div>

        {selectedUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) handleCloseAdjust(); }}>
            <div role="dialog" aria-modal="true" aria-labelledby="adjust-points-title" className="max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card shadow-2xl sm:max-h-[calc(100dvh-2rem)]">
              <div className="p-4 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 id="adjust-points-title" className="text-lg font-bold text-text-primary">Adjust referral points</h2>
                  <button
                    onClick={handleCloseAdjust}
                    className="inline-flex items-center justify-center rounded p-1 text-text-muted transition-colors hover:bg-card-secondary hover:text-text-primary"
                    aria-label="Close"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                <AdjustPointsPage user={selectedUser} onClose={handleCloseAdjust} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PointsPage;
