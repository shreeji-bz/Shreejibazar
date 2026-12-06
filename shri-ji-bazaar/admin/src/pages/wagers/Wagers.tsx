import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DollarSign, TrendingUp, Clock, RefreshCw } from 'lucide-react';
import { useSelector, useDispatch } from 'react-redux';
import type { RootState, AppDispatch } from '../../store';
import { fetchWagers, setFilters, clearError } from '../../store/wager.slice';
import type { WagerFilters } from '../../types/wager.types';
import { Table, TableRow, TableCell } from '../../components/common/Table';
import { Button } from '../../components/common/Button';
import { Input, Select } from '../../components/common';
import { Pagination } from '../../components/tables/Pagination';
import { AdminStatsCard } from '../../components/common/StatsCard';
import { fetchGames } from '../../services/game.service';

const PLAY_TYPE_COLORS: Record<string, { bg: string; text: string }> = {
  single: { bg: 'bg-info/15', text: 'text-info' },
  jodi: { bg: 'bg-gold/15', text: 'text-gold' },
  panel: { bg: 'bg-warning/15', text: 'text-warning' },
  double: { bg: 'bg-info/15', text: 'text-info' },
  crossing: { bg: 'bg-success/15', text: 'text-success' },
  palti: { bg: 'bg-warning/15', text: 'text-warning' },
};

const WAGER_STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  pending: { bg: 'bg-warning/15', text: 'text-warning' },
  active: { bg: 'bg-info/15', text: 'text-info' },
  won: { bg: 'bg-success/15', text: 'text-success' },
  lost: { bg: 'bg-error/15', text: 'text-error' },
  void: { bg: 'bg-text-muted/15', text: 'text-text-muted' },
};

export const Wagers = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { list, loading, error, filters, pagination } = useSelector(
    (state: RootState) => state.wager
  );

  const [games, setGames] = useState<{ id: string; name: string }[]>([]);
  const [localSearch, setLocalSearch] = useState(filters.search || '');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  useEffect(() => {
    fetchGames({ page: 1, limit: 100 })
      .then((response: any) => {
        const rows = Array.isArray(response?.data) ? response.data : [];
        setGames(rows.map((game: any) => ({ id: game.id, name: game.name })));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    dispatch(clearError());
    dispatch(fetchWagers(filters as WagerFilters)).finally(() => setLastUpdated(new Date()));
  }, [filters]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      dispatch(fetchWagers(filters as WagerFilters)).finally(() => setLastUpdated(new Date()));
    }, 15000);
    return () => window.clearInterval(timer);
  }, [dispatch, filters]);

  useEffect(() => {
    const timer = setTimeout(() => {
      dispatch(setFilters({ search: localSearch || undefined, page: 1 }));
    }, 400);
    return () => clearTimeout(timer);
  }, [localSearch]);

  const handleGameChange = (gameId: string) => {
    dispatch(setFilters({ gameId: gameId || undefined, page: 1 }));
  };

  const handleStatusChange = (status: string) => {
    dispatch(setFilters({ status: status || undefined, page: 1 }));
  };

  const handlePlayTypeChange = (playType: string) => {
    dispatch(setFilters({ playType: playType || undefined, page: 1 }));
  };

  const handleResultStatusChange = (resultStatus: string) => {
    dispatch(setFilters({ resultStatus: resultStatus || undefined, page: 1 }));
  };

  const handleDateFromChange = (dateFrom: string) => {
    dispatch(setFilters({ dateFrom: dateFrom || undefined, page: 1 }));
  };

  const handleDateToChange = (dateTo: string) => {
    dispatch(setFilters({ dateTo: dateTo || undefined, page: 1 }));
  };

  const handlePageChange = (page: number) => {
    dispatch(setFilters({ page }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const totalStaked = list.reduce((sum, w) => sum + w.stake, 0);
  const totalPayouts = list.reduce((sum, w) => sum + w.potentialPayout, 0);
  const pendingSettlements = list.filter((w) => w.status === 'active' || w.status === 'pending').length;
  const wonOnPage = list.filter((w) => w.resultStatus === 'won' || w.status === 'won').length;
  const lostOnPage = list.filter((w) => w.resultStatus === 'lost' || w.status === 'lost').length;

  return (
    <div className="p-4 sm:p-6">
      <div className="mb-6"><h1 className="text-2xl font-bold text-text-primary">Wagers</h1><p className="mt-1 text-sm text-text-muted">Review individual plays, stakes, potential payouts, settlement outcomes, and user details.</p></div>

      {error && (
        <div className="mb-4 px-4 py-3 bg-error/15 text-error rounded-lg text-sm">{error}</div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-4 mb-6">
        <AdminStatsCard title="Total Wagers" value={pagination.total} icon={DollarSign} />
        <AdminStatsCard title="Stake on This Page" value={`₹${totalStaked.toLocaleString('en-IN')}`} icon={TrendingUp} />
        <AdminStatsCard title="Potential Payout on This Page" value={`₹${totalPayouts.toLocaleString('en-IN')}`} icon={TrendingUp} />
        <AdminStatsCard title="Pending on This Page" value={pendingSettlements} icon={Clock} />
        <AdminStatsCard title="Won on This Page" value={wonOnPage} icon={TrendingUp} />
        <AdminStatsCard title="Lost on This Page" value={lostOnPage} icon={Clock} />
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="p-4 border-b border-border flex flex-wrap items-center gap-3">
          <Input
            placeholder="Search by user or selection..."
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            className="w-64"
          />
          <Select value={filters.gameId || ''} onChange={(e) => handleGameChange(e.target.value)} className="w-48">
            <option value="">All Games</option>
            {games.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </Select>
          <Select value={filters.status || ''} onChange={(e) => handleStatusChange(e.target.value)} className="w-40">
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="active">Active</option>
            <option value="won">Won</option>
            <option value="lost">Lost</option>
            <option value="void">Void</option>
          </Select>
          <Select value={filters.playType || ''} onChange={(e) => handlePlayTypeChange(e.target.value)} className="w-40">
            <option value="">All Play Types</option>
            {['single', 'jodi', 'panel', 'double', 'crossing', 'palti', 'bahar'].map((type) => <option key={type} value={type}>{type.charAt(0).toUpperCase() + type.slice(1)}</option>)}
          </Select>
          <Select value={filters.resultStatus || ''} onChange={(e) => handleResultStatusChange(e.target.value)} className="w-40">
            <option value="">All Outcomes</option><option value="pending">Awaiting result</option><option value="won">Won</option><option value="lost">Lost</option><option value="void">Void</option>
          </Select>
          <input
            type="date"
            value={filters.dateFrom || ''}
            onChange={(e) => handleDateFromChange(e.target.value)}
            className="w-40 px-3 py-2 bg-card-secondary border border-border rounded-lg text-text-primary text-sm"
            placeholder="From"
          />
          <input
            type="date"
            value={filters.dateTo || ''}
            onChange={(e) => handleDateToChange(e.target.value)}
            className="w-40 px-3 py-2 bg-card-secondary border border-border rounded-lg text-text-primary text-sm"
            placeholder="To"
          />
          <Button variant="outline" onClick={() => dispatch(fetchWagers(filters as WagerFilters)).finally(() => setLastUpdated(new Date()))}>
            <RefreshCw size={15} className="mr-2" /> Refresh
          </Button>
          {lastUpdated && <span className="text-xs text-text-muted">Updated {lastUpdated.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })}</span>}
          {(filters.status || filters.playType || filters.resultStatus || filters.gameId || filters.dateFrom || filters.dateTo || filters.search) && (
            <Button
              variant="outline"
              onClick={() => {
                dispatch(setFilters({ status: undefined, playType: undefined, resultStatus: undefined, gameId: undefined, dateFrom: undefined, dateTo: undefined, search: undefined, page: 1 }));
                setLocalSearch('');
              }}
            >
              Clear Filters
            </Button>
          )}
        </div>

        <Table headers={['ID', 'User', 'Game', 'Round / Market', 'Play Type', 'Selection', 'Stake', 'Potential Payout', 'Status', 'Result', 'Played At (IST)', 'Actions']}>
          {loading ? (
            <TableRow>
              <TableCell colSpan={12}>
                <div className="text-center py-8 text-text-muted">Loading wagers...</div>
              </TableCell>
            </TableRow>
          ) : list.length === 0 ? (
            <TableRow>
              <TableCell colSpan={12}>
                <div className="text-center py-8 text-text-muted">No wagers found</div>
              </TableCell>
            </TableRow>
          ) : (
            list.map((w) => (
              <TableRow key={w.id}>
                <TableCell className="font-mono text-xs">{w.id.slice(0, 8)}</TableCell>
                <TableCell>
                  <div>
                    <p className="font-medium text-text-primary text-sm">{w.userName}</p>
                    <p className="text-xs text-text-muted">{w.userMobile}</p>
                  </div>
                </TableCell>
                <TableCell className="text-sm">{w.gameName}</TableCell>
                <TableCell className="text-xs">
                  <div>#{String(w.roundNumber || '-')}</div>
                  {w.roundStartTime && <div className="text-text-muted">{new Date(w.roundStartTime).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</div>}
                  {w.roundEndTime && <div className="text-text-muted">Closes {new Date(w.roundEndTime).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })}</div>}
                </TableCell>
                <TableCell>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${PLAY_TYPE_COLORS[w.playType]?.bg ?? 'bg-text-muted/15'} ${PLAY_TYPE_COLORS[w.playType]?.text ?? 'text-text-muted'}`}>
                    {w.playType}
                  </span>
                </TableCell>
                <TableCell className="text-sm">{w.selection}{w.playType === 'palti' ? (w.palti ? ' · With Palti' : ' · Without Palti') : ''}</TableCell>
                <TableCell className="text-sm">₹{Number(w.stake || 0).toLocaleString('en-IN')}</TableCell>
                <TableCell className="text-sm">₹{Number(w.potentialPayout || 0).toLocaleString('en-IN')}</TableCell>
                <TableCell>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${WAGER_STATUS_COLORS[w.status]?.bg ?? 'bg-text-muted/15'} ${WAGER_STATUS_COLORS[w.status]?.text ?? 'text-text-muted'}`}>
                    {w.status}
                  </span>
                </TableCell>
                <TableCell className="text-sm">{w.resultText || w.resultStatus || '-'}</TableCell>
                <TableCell className="text-xs text-text-muted whitespace-nowrap">{new Date(w.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })}</TableCell>
                <TableCell>
                  <Link to={`/wagers/${w.id}`}>
                    <Button variant="outline" className="text-xs px-3 py-1.5">View</Button>
                  </Link>
                </TableCell>
              </TableRow>
            ))
          )}
        </Table>

        {pagination.totalPages > 1 && (
          <Pagination
            currentPage={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={handlePageChange}
          />
        )}
      </div>
    </div>
  );
};

export default Wagers;
