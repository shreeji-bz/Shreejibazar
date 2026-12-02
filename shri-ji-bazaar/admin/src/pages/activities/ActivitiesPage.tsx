import { useEffect, useState } from 'react';
import { Search, Loader2 } from 'lucide-react';
import { get } from '../../services/api';

interface Activity {
  id: string;
  userId: string;
  userName?: string;
  userMobile?: string;
  activityType: string;
  description: string;
  pointsChange: number;
  gameName?: string;
  createdAt: string;
}

export const ActivitiesPage = () => {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchUserId, setSearchUserId] = useState('');
  const [filterType, setFilterType] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const loadActivities = async () => {
    setLoading(true);
    setError(null);
    try {
      const response: any = await get('/v1/admin/wagers', {
        page,
        limit: 100,
        search: searchUserId.trim() || undefined,
        playType: filterType.trim() || undefined,
      });
      if (response.success) {
        setActivities((response.data || []).map((wager: any) => ({
          id: wager.id,
          userId: wager.userId,
          userName: wager.userName,
          userMobile: wager.userMobile,
          activityType: wager.playType,
          description: `${wager.selection} · Round ${wager.roundNumber || '—'} · ${wager.status}`,
          pointsChange: -Number(wager.stake || 0),
          gameName: wager.gameName,
          createdAt: wager.createdAt,
        })));
        setTotalPages(response.meta?.totalPages || 1);
      }
    } catch (e: any) {
      setError(e.message || 'Failed to load activities');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadActivities(); }, 250);
    return () => window.clearTimeout(timer);
  }, [page, searchUserId, filterType]);

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const formatPoints = (points: number) => {
    const sign = points > 0 ? '+' : '';
    return `${sign}${points}`;
  };

  const POINTS_STYLES: Record<string, string> = {
    positive: 'text-success',
    negative: 'text-error',
    neutral: 'text-text-muted',
  };

  const getPointsStyle = (points: number): string => {
    if (points > 0) return POINTS_STYLES.positive;
    if (points < 0) return POINTS_STYLES.negative;
    return POINTS_STYLES.neutral;
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-text-primary">User Play Activity</h1>
        </div>

        {error && (
          <div className="mb-4 p-3 border border-error/30 bg-error/10 text-error rounded-xl text-sm">
            {error}
          </div>
        )}

        <div className="bg-card border border-border rounded-xl p-6">
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
              <input
                type="text"
                value={searchUserId}
                onChange={(e) => { setSearchUserId(e.target.value); setPage(1); }}
                placeholder="Search by user name, mobile, ID, or selection..."
                className="w-full pl-9 pr-4 py-2 bg-card-secondary border border-border rounded-lg text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-gold"
              />
            </div>
            <input
              type="text"
              value={filterType}
              onChange={(e) => { setFilterType(e.target.value); setPage(1); }}
              placeholder="Filter by play type (e.g. jodi)..."
              className="min-w-[200px] px-4 py-2 bg-card-secondary border border-border rounded-lg text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-gold"
            />
            <button
              onClick={() => void loadActivities()}
              className="px-4 py-2 bg-gold text-text-primary text-sm font-medium rounded-lg hover:bg-gold-bright transition-colors"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-8 h-8 text-text-muted animate-spin" />
              <span className="ml-3 text-text-muted">Loading activities...</span>
            </div>
          ) : activities.length === 0 ? (
            <div className="text-center py-16 text-text-muted">
              No plays found for these filters
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="px-4 py-3 text-left text-text-muted font-medium">User</th>
                      <th className="px-4 py-3 text-left text-text-muted font-medium">Activity Type</th>
                      <th className="px-4 py-3 text-left text-text-muted font-medium">Description</th>
                      <th className="px-4 py-3 text-left text-text-muted font-medium">Points Change</th>
                      <th className="px-4 py-3 text-left text-text-muted font-medium">Game</th>
                      <th className="px-4 py-3 text-left text-text-muted font-medium">Created At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {activities.map((activity) => (
                      <tr key={activity.id} className="hover:bg-card-secondary">
                        <td className="px-4 py-3">
                          <div>
                            <div className="font-medium text-text-primary">{activity.userName || 'User'}</div>
                            <div className="text-xs text-text-muted">{activity.userMobile || '—'}</div>
                            <div className="text-xs text-text-muted font-mono">{activity.userId}</div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-text-secondary">
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-gold/15 text-gold">
                            {activity.activityType}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-text-secondary">{activity.description}</td>
                        <td className="px-4 py-3">
                          <span className={`font-semibold ${getPointsStyle(activity.pointsChange)}`}>
                            {formatPoints(activity.pointsChange)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-text-secondary">{activity.gameName || '-'}</td>
                        <td className="px-4 py-3 text-text-secondary whitespace-nowrap">
                          {formatDate(activity.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between mt-4 pt-4 border-t border-border text-sm text-text-muted">
                <span>
                  Showing {activities.length} plays
                </span>
              </div>
              {totalPages > 1 && (
                <div className="mt-4 flex items-center justify-end gap-3 text-sm">
                  <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded border border-border px-3 py-1.5 disabled:opacity-40">Previous</button>
                  <span className="text-text-muted">Page {page} of {totalPages}</span>
                  <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded border border-border px-3 py-1.5 disabled:opacity-40">Next</button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ActivitiesPage;
