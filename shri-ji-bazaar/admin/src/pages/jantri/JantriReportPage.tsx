import { useCallback, useEffect, useState } from 'react';
import { BarChart3, Loader2, RefreshCw } from 'lucide-react';
import { reportsService, type JantriCell, type JantriData } from '../../services/reports.service';
import { getGames } from '../../services/authService';
import { Button } from '../../components/common/Button';

interface Game { id: string; name: string; }

const todayInput = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const amount = (value: number) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

function NumberGrid({ title, cells, result, columns = 10 }: {
  title: string; cells: JantriCell[]; result?: string | null; columns?: number;
}) {
  return (
    <section className="bg-card border border-border rounded-xl overflow-hidden">
      <h2 className="px-4 py-3 bg-card-secondary text-sm font-semibold text-text-primary">{title}</h2>
      <div className="overflow-x-auto">
        <div className="grid gap-px bg-border" style={{ minWidth: `${columns * 52}px`, gridTemplateColumns: `repeat(${columns}, minmax(48px, 1fr))` }}>
          {cells.map((cell) => {
            const winner = result != null && cell.selection === result;
            return (
              <div key={cell.selection} title={`${cell.betCount} bets · Staked ${amount(cell.stake)} · Paid ${amount(cell.payout)}`}
                className={`min-h-[58px] bg-card p-1.5 text-center ${winner ? 'ring-2 ring-inset ring-gold-bright bg-gold/10' : ''} ${cell.payout > 0 ? 'text-success' : 'text-text-secondary'}`}>
                <div className={`font-semibold tabular-nums ${winner ? 'text-gold-bright' : 'text-text-primary'}`}>{cell.selection}</div>
                <div className="text-[10px] tabular-nums">{amount(cell.stake)}</div>
                {cell.payout > 0 && <div className="text-[10px] font-semibold tabular-nums">Won {amount(cell.payout)}</div>}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export const JantriReportPage = () => {
  const [games, setGames] = useState<Game[]>([]);
  const [gameId, setGameId] = useState('');
  const [date, setDate] = useState(todayInput);
  const [report, setReport] = useState<JantriData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadGames = useCallback(async () => {
    try {
      const response: any = await getGames({ page: 1, limit: 100 });
      const available = response.data || [];
      setGames(available);
      setGameId((current) => current || available[0]?.id || '');
      if (available.length === 0) setLoading(false);
    } catch (failure: any) {
      setError(failure?.message || 'Unable to load markets');
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadGames(); }, [loadGames]);

  const loadReport = useCallback(async () => {
    if (!gameId || !date) return;
    setLoading(true);
    setError(null);
    try {
      setReport(await reportsService.getJantri(gameId, date));
    } catch (failure: any) {
      setReport(null);
      setError(failure?.message || 'Unable to load Jantri');
    } finally {
      setLoading(false);
    }
  }, [date, gameId]);

  useEffect(() => { void loadReport(); }, [loadReport]);

  const moneyCards = report ? [
    ['Total bets', amount(report.totalBets)],
    ['Winning amount paid', amount(report.totalWinnings)],
    ['Net', amount(report.net)],
  ] : [];

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex items-center gap-2">
        <BarChart3 size={22} className="text-gold-bright" />
        <h1 className="text-2xl font-bold text-text-primary">Jantri</h1>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-card p-4 md:grid-cols-[1fr_1fr_auto]">
        <label className="space-y-1 text-sm text-text-secondary">
          Market
          <select value={gameId} onChange={(event) => setGameId(event.target.value)} className="w-full rounded-lg border border-border bg-card-secondary px-3 py-2 text-text-primary">
            {games.map((game) => <option key={game.id} value={game.id}>{game.name}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-sm text-text-secondary">
          Market date
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="w-full rounded-lg border border-border bg-card-secondary px-3 py-2 text-text-primary" />
        </label>
        <div className="flex items-end">
          <Button variant="secondary" onClick={() => void loadReport()} disabled={loading || !gameId} className="w-full">
            {loading ? <Loader2 size={16} className="mr-2 animate-spin" /> : <RefreshCw size={16} className="mr-2" />}
            Refresh
          </Button>
        </div>
      </div>

      {error && <div className="rounded-lg border border-error bg-error/10 p-3 text-sm text-error">{error}</div>}

      {loading ? <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-gold-bright" /></div> : report && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {moneyCards.map(([label, value]) => (
              <div key={label} className="rounded-xl border border-border bg-card p-4">
                <div className="text-sm text-text-muted">{label}</div>
                <div className="mt-1 text-xl font-bold text-text-primary">{value}</div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <div className="text-sm text-text-muted">{report.gameName} · {report.date}</div>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <div className="text-3xl font-bold tracking-widest text-text-primary">{report.result || '— —'}</div>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${report.status === 'result_declared' ? 'bg-success/15 text-success' : 'bg-gold/15 text-gold'}`}>
                {report.status === 'result_declared' ? 'Result declared' : report.status === 'no_market' ? 'No market' : 'Result not declared yet'}
              </span>
              {report.result && <span className="text-sm text-text-secondary">Open {report.andarResult} · Close {report.baharResult}</span>}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <NumberGrid title={`Double Digit (00–99) · Result ${report.result || '—'}`} cells={report.jodi} result={report.result} />
            <NumberGrid title="Open / Andar (0–9)" cells={report.andar} result={report.andarResult} columns={10} />
            <NumberGrid title="Close / Bahar (0–9)" cells={report.bahar} result={report.baharResult} columns={10} />
            <NumberGrid title="Triple Digit (000–999)" cells={report.panel} result={report.result.length === 3 ? report.result : null} columns={10} />
          </div>
        </>
      )}
    </div>
  );
};

export default JantriReportPage;
