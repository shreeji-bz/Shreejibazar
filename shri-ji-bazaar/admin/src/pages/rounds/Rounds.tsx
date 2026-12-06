import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, CheckCircle, Clock3, Loader2, Plus, RefreshCw } from 'lucide-react';
import { createRound } from '../../services/round.service';
import { getRounds, closeRound, saveResult, declareResult, getGames } from '../../services/authService';
import { Button } from '../../components/common/Button';
import { Modal, Input } from '../../components/common';
import type { Round } from '../../types/round.types';

interface Game { id: string; name: string; openingTime?: string; closingTime?: string; resultTime?: string; status?: string; }

const todayInIndia = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const marketDateOf = (value: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
const monthLabel = (month: string) => {
  const [year, number] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(new Date(year, number - 1, 1));
};
const shiftMonth = (month: string, delta: number) => {
  const [year, number] = month.split('-').map(Number);
  const date = new Date(year, number - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
};
const shortTime = (value?: string) => value ? value.slice(0, 5) : '—';
const formatSelectedDate = (value: string) => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${value}T12:00:00+05:30`));

const statusStyle: Record<string, string> = {
  pending: 'bg-warning/15 text-warning',
  open: 'bg-info/15 text-info',
  closed: 'bg-text-muted/15 text-text-muted',
  result_declared: 'bg-success/15 text-success',
};

export const Rounds = () => {
  const [games, setGames] = useState<Game[]>([]);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [selectedGameId, setSelectedGameId] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayInIndia);
  const [viewMonth, setViewMonth] = useState(() => todayInIndia().slice(0, 7));
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [selectedRound, setSelectedRound] = useState<Round | null>(null);
  const [resultValue, setResultValue] = useState('');
  const [resultMode, setResultMode] = useState<'save' | 'declare'>('save');

  const selectedGame = games.find((game) => game.id === selectedGameId);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    let cancelled = false;
    getGames({ page: 1, limit: 100 })
      .then((response: any) => {
        if (response?.success === false) throw new Error(response.message || 'Failed to load games');
        const list = Array.isArray(response?.data) ? response.data : [];
        if (!cancelled) {
          const active = list.filter((game: Game) => game.status !== 'inactive' && game.status !== 'deleted');
          setGames(active);
          setSelectedGameId((current) => current || active[0]?.id || '');
        }
      })
      .catch((failure: any) => { if (!cancelled) setError(failure?.message || 'Failed to load games'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const loadRounds = useCallback(async (silent = false) => {
    if (!selectedGameId) { setRounds([]); if (!silent) setLoading(false); return; }
    if (!silent) setLoading(true);
    setError(null);
    try {
      const response: any = await getRounds({ gameId: selectedGameId, month: viewMonth, page: 1, limit: 100 });
      if (response?.success === false) throw new Error(response.message || 'Failed to load market rounds');
      setRounds(Array.isArray(response?.data) ? response.data : []);
    } catch (failure: any) {
      setRounds([]);
      setError(failure?.message || 'Failed to load market rounds');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [selectedGameId, viewMonth]);

  useEffect(() => {
    void loadRounds();
    // Pick up automatic market closure without requiring a manual refresh.
    const timer = window.setInterval(() => void loadRounds(true), 30_000);
    return () => window.clearInterval(timer);
  }, [loadRounds]);

  const roundsByDate = useMemo(() => {
    const map = new Map<string, Round>();
    rounds.forEach((round) => map.set(marketDateOf(round.startTime), round));
    return map;
  }, [rounds]);

  const [year, monthNumber] = viewMonth.split('-').map(Number);
  const daysCount = new Date(year, monthNumber, 0).getDate();
  const firstWeekday = new Date(year, monthNumber - 1, 1).getDay();
  const calendarCells: Array<{ date: string; day: number } | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysCount }, (_, index) => ({ date: `${viewMonth}-${String(index + 1).padStart(2, '0')}`, day: index + 1 })),
  ];
  while (calendarCells.length % 7 !== 0) calendarCells.push(null);
  const selectedRoundForDate = roundsByDate.get(selectedDate);
  const roundSummary = [
    { label: 'Days in month', value: daysCount },
    { label: 'Open', value: rounds.filter(round => round.status === 'open').length },
    { label: 'Closed · awaiting result', value: rounds.filter(round => round.status === 'closed').length },
    { label: 'Result declared', value: rounds.filter(round => round.status === 'result_declared').length },
    { label: 'Rounds created', value: rounds.length },
  ];

  const openResult = (round: Round, mode: 'save' | 'declare') => {
    setSelectedRound(round);
    setResultMode(mode);
    setResultValue(mode === 'declare' ? round.result || '' : round.result || '');
    setResultModalOpen(true);
  };

  const handleCreateRound = async () => {
    if (!selectedGame || selectedRoundForDate || busy) return;
    setBusy(true);
    setError(null);
    try {
      const response: any = await createRound({ gameId: selectedGame.id, date: selectedDate });
      if (response?.success === false) throw new Error(response.message || 'Could not create market round');
      setToast({ type: 'success', message: `Market round created for ${selectedGame.name} on ${selectedDate}.` });
      await loadRounds();
    } catch (failure: any) {
      setToast({ type: 'error', message: failure?.message || 'Could not create market round.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCloseRound = async (round: Round) => {
    if (round.status !== 'open' || busy) return;
    setBusy(true);
    setError(null);
    try {
      const response: any = await closeRound(round.id);
      if (response?.success === false) throw new Error(response.message || 'Failed to close round');
      setToast({ type: 'success', message: 'Market closed. You can now declare its result.' });
      await loadRounds();
    } catch (failure: any) {
      setToast({ type: 'error', message: failure?.message || 'Failed to close market.' });
    } finally {
      setBusy(false);
    }
  };

  const handleResultSubmit = async () => {
    if (!selectedRound || !/^\d{2}$/.test(resultValue.trim()) || busy) return;
    setBusy(true);
    setError(null);
    try {
      const response: any = resultMode === 'save'
        ? await saveResult(selectedRound.id, resultValue.trim())
        : await declareResult(selectedRound.id, resultValue.trim());
      if (response?.success === false) throw new Error(response.message || `Failed to ${resultMode} result`);
      setResultModalOpen(false);
      setSelectedRound(null);
      setToast({ type: 'success', message: resultMode === 'save' ? 'Result saved.' : 'Result declared and settlement started.' });
      await loadRounds();
    } catch (failure: any) {
      setToast({ type: 'error', message: failure?.message || `Failed to ${resultMode} result.` });
    } finally {
      setBusy(false);
    }
  };

  const goToMonth = (month: string) => {
    setViewMonth(month);
    if (selectedDate.slice(0, 7) !== month) setSelectedDate(`${month}-01`);
  };

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2"><CalendarDays size={22} className="text-gold-bright"/><h1 className="text-2xl font-bold text-text-primary">Market calendar</h1></div>
          <p className="mt-1 text-sm text-text-muted">One scheduled market round per game, per day. Times come from the game settings.</p>
        </div>
        <Button variant="secondary" onClick={() => void loadRounds()} disabled={loading || !selectedGameId} className="min-h-10">
          {loading ? <Loader2 size={16} className="mr-2 animate-spin"/> : <RefreshCw size={16} className="mr-2"/>}Refresh
        </Button>
      </div>

      {toast && <div role="status" className={`fixed right-5 top-5 z-[70] flex max-w-[min(92vw,30rem)] items-center gap-3 rounded-xl border bg-card px-4 py-3 text-sm shadow-xl ${toast.type === 'success' ? 'border-success/30 text-success' : 'border-error/30 text-error'}`}>
        <span>{toast.message}</span><button type="button" onClick={() => setToast(null)} className="ml-auto text-text-muted" aria-label="Dismiss notification">×</button>
      </div>}
      {error && <div role="alert" className="rounded-lg border border-error/30 bg-error/10 p-3 text-sm text-error">{error}</div>}

      <section className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-card p-4 md:grid-cols-[minmax(220px,1fr)_auto] md:items-end">
        <label className="space-y-1 text-sm text-text-secondary">Game
          <select value={selectedGameId} onChange={(event) => setSelectedGameId(event.target.value)} className="w-full rounded-lg border border-border bg-card-secondary px-3 py-2.5 text-text-primary">
            {games.map((game) => <option key={game.id} value={game.id}>{game.name}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap items-end justify-start gap-2 md:justify-end">
          <div className="flex min-h-10 items-center justify-between gap-3 rounded-lg border border-border bg-card-secondary px-2 py-1.5">
            <button type="button" onClick={() => goToMonth(shiftMonth(viewMonth, -1))} className="flex h-9 w-9 items-center justify-center rounded-md text-text-secondary hover:bg-card hover:text-text-primary" aria-label="Previous month"><ChevronLeft size={18}/></button>
            <div className="min-w-36 text-center font-semibold text-text-primary">{monthLabel(viewMonth)}</div>
            <button type="button" onClick={() => goToMonth(shiftMonth(viewMonth, 1))} className="flex h-9 w-9 items-center justify-center rounded-md text-text-secondary hover:bg-card hover:text-text-primary" aria-label="Next month"><ChevronRight size={18}/></button>
          </div>
          <Button variant="outline" onClick={() => { const today = todayInIndia(); setSelectedDate(today); setViewMonth(today.slice(0, 7)); }} className="min-h-10">Today</Button>
          <Button onClick={() => void handleCreateRound()} disabled={!selectedGame || !!selectedRoundForDate || busy || loading} className="min-h-10">
            {busy ? <Loader2 size={16} className="mr-2 animate-spin"/> : <Plus size={16} className="mr-2"/>}
            {busy ? 'Working…' : selectedRoundForDate ? 'Round already created' : 'Create round'}
          </Button>
        </div>
      </section>

      <section aria-label="Monthly round summary" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {roundSummary.map((item) => <div key={item.label} className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs font-medium text-text-muted">{item.label}</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-text-primary">{item.value}</p>
        </div>)}
      </section>

      {selectedGame && <section aria-label={`${selectedGame.name} schedule`} className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-3 sm:px-4 sm:py-3">
        <div className="flex w-full items-center border-b border-border pb-2">
          <span className="text-sm font-semibold text-text-primary">{selectedGame.name}</span>
          <span className="ml-2 text-xs text-text-muted">Schedule</span>
        </div>
        <div className="flex min-w-[180px] flex-1 items-center gap-2 rounded-lg bg-card-secondary px-3 py-2">
          <Clock3 size={15} aria-hidden="true" className="shrink-0 text-gold-bright"/>
          <span className="text-xs text-text-muted">Opens</span><span className="ml-auto whitespace-nowrap text-sm font-semibold tabular-nums text-text-primary">{shortTime(selectedGame.openingTime)}</span>
        </div>
        <div className="flex min-w-[180px] flex-1 items-center gap-2 rounded-lg bg-card-secondary px-3 py-2">
          <Clock3 size={15} aria-hidden="true" className="shrink-0 text-gold-bright"/>
          <span className="text-xs text-text-muted">Closes</span><span className="ml-auto whitespace-nowrap text-sm font-semibold tabular-nums text-text-primary">{shortTime(selectedGame.closingTime)}</span>
        </div>
        {selectedGame.resultTime && <div className="flex min-w-[180px] flex-1 items-center gap-2 rounded-lg bg-card-secondary px-3 py-2">
          <Clock3 size={15} aria-hidden="true" className="shrink-0 text-gold-bright"/>
          <span className="text-xs text-text-muted">Result</span><span className="ml-auto whitespace-nowrap text-sm font-semibold tabular-nums text-text-primary">{shortTime(selectedGame.resultTime)}</span>
        </div>}
      </section>}

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="grid border-b border-border bg-card-secondary" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <div key={day} className="px-1 py-3 text-center text-xs font-semibold text-text-muted sm:text-sm">{day}</div>)}
        </div>
        {loading ? <div className="flex items-center justify-center gap-2 py-16 text-sm text-text-muted"><Loader2 size={18} className="animate-spin text-gold-bright"/>Loading calendar…</div> : (
          <div className="grid" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
            {calendarCells.map((cell, index) => {
              if (!cell) return <div key={`empty-${index}`} aria-hidden="true" className="min-h-[76px] border-b border-r border-border bg-card-secondary/30 sm:min-h-[104px]"/>;
              const round = roundsByDate.get(cell.date);
              const selected = cell.date === selectedDate;
              const statusColor = round ? (statusStyle[round.status] || 'text-text-muted') : 'text-text-muted';
              const detail = round?.result ? `Result ${round.result}` : round ? round.status.replace('_', ' ') : 'No round';
              return <button key={cell.date} type="button" onClick={() => setSelectedDate(cell.date)} aria-label={`${formatSelectedDate(cell.date)}${round ? `, ${detail}` : ', no round created'}`} className={`flex min-h-[76px] flex-col items-center justify-center gap-0.5 border-b border-r border-border px-0.5 py-2 text-center transition-colors sm:min-h-[104px] ${selected ? 'bg-gold/10 ring-2 ring-inset ring-gold' : 'hover:bg-card-secondary/70'}`}>
                <span className={`text-lg font-bold leading-tight tabular-nums sm:text-2xl ${selected ? 'text-gold-bright' : 'text-text-primary'}`}>{String(cell.day).padStart(2, '0')}</span>
                <span className={`max-w-full truncate text-[10px] font-medium capitalize leading-tight sm:text-xs ${round?.result ? 'text-gold-bright' : statusColor}`}>{detail}</span>
              </button>;
            })}
          </div>
        )}
        <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-border px-4 py-3 text-xs text-text-muted">
          {Object.entries({ open: 'Open', closed: 'Closed', result_declared: 'Result declared' }).map(([status, label]) => <span key={status} className="inline-flex items-center gap-1.5"><i className={`h-2.5 w-2.5 rounded-full ${status === 'open' ? 'bg-info' : status === 'closed' ? 'bg-text-muted' : 'bg-success'}`}/>{label}</span>)}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">Selected market date</p>
            <h2 className="mt-1 text-lg font-bold text-text-primary">{formatSelectedDate(selectedDate)}</h2>
            {selectedGame && <p className="mt-1 text-sm text-text-secondary">{selectedGame.name} · Opens {shortTime(selectedGame.openingTime)} · Closes {shortTime(selectedGame.closingTime)}</p>}
          </div>
          {selectedRoundForDate ? <span style={{ display: 'inline-flex', width: 'max-content', height: 'auto', alignSelf: 'flex-start' }} className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold capitalize leading-5 ${statusStyle[selectedRoundForDate.status] || 'bg-card-secondary text-text-muted'}`}>{selectedRoundForDate.status.replace('_', ' ')}</span> : <span style={{ display: 'inline-flex', width: 'max-content', height: 'auto', alignSelf: 'flex-start' }} className="shrink-0 rounded-full bg-card-secondary px-3 py-1 text-xs font-semibold leading-5 text-text-muted">No round created</span>}
        </div>

        {selectedRoundForDate ? <div className="mt-4 rounded-lg border border-border bg-card-secondary/50 p-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div><div className="text-xs text-text-muted">Round</div><div className="mt-0.5 font-medium text-text-primary">#{String(selectedRoundForDate.roundNumber).padStart(3, '0')}</div></div>
              <div><div className="text-xs text-text-muted">Result</div><div className="mt-0.5 font-bold text-gold-bright">{selectedRoundForDate.result || '— —'}</div></div>
              <div><div className="text-xs text-text-muted">Opens</div><div className="mt-0.5 text-text-primary">{new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }).format(new Date(selectedRoundForDate.startTime))}</div></div>
              <div><div className="text-xs text-text-muted">Closes</div><div className="mt-0.5 text-text-primary">{new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }).format(new Date(selectedRoundForDate.endTime))}</div></div>
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedRoundForDate.status === 'open' && <>
                <Button variant="outline" disabled={busy} onClick={() => openResult(selectedRoundForDate, 'save')}>{selectedRoundForDate.result ? 'Update result' : 'Save result'}</Button>
                <Button variant="outline" disabled={busy} onClick={() => void handleCloseRound(selectedRoundForDate)}>Close market</Button>
              </>}
              {selectedRoundForDate.status === 'closed' && <Button disabled={busy} onClick={() => openResult(selectedRoundForDate, 'declare')}><CheckCircle size={16} className="mr-2"/>Declare result</Button>}
              {selectedRoundForDate.status === 'result_declared' && <span className="inline-flex items-center gap-2 rounded-lg bg-success/10 px-3 py-2 text-sm font-medium text-success"><CheckCircle size={16}/>Completed</span>}
            </div>
          </div>
        </div> : <div className="mt-4 rounded-lg border border-dashed border-border bg-card-secondary/30 p-4">
          <div className="text-sm leading-6 text-text-secondary">No market round exists for this date. Use <span className="font-semibold text-text-primary">Create round</span> above the calendar to create it using this game’s configured opening and closing times.</div>
        </div>}
      </section>

      <Modal isOpen={resultModalOpen} onClose={() => !busy && setResultModalOpen(false)} title={resultMode === 'save' ? 'Save market result' : 'Declare market result'}>
        {selectedRound && <div className="space-y-4">
          <div className="rounded-lg bg-card-secondary p-3 text-sm text-text-secondary">{selectedRound.gameName} · {formatSelectedDate(selectedDate)}</div>
          <Input label="Two-digit result" placeholder="Example: 42" value={resultValue} onChange={(event) => setResultValue(event.target.value.replace(/\D/g, '').slice(0, 2))} maxLength={2} inputMode="numeric" autoFocus />
          {resultMode === 'declare' && <p className="text-xs text-text-muted">Declaring the result completes this market and triggers settlement for winning plays.</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" disabled={busy} onClick={() => setResultModalOpen(false)}>Cancel</Button>
            <Button disabled={busy || !/^\d{2}$/.test(resultValue)} onClick={() => void handleResultSubmit()}>{busy ? 'Saving…' : resultMode === 'save' ? 'Save result' : 'Declare result'}</Button>
          </div>
        </div>}
      </Modal>
    </div>
  );
};

export default Rounds;
