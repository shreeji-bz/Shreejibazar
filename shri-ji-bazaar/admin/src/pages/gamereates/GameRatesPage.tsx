import { useEffect, useState } from 'react';
import { Loader2, SlidersHorizontal } from 'lucide-react';
import { gameratesService, type PlayConfig } from '../../services/gamerates.service';
import { Button } from '../../components/common/Button';

const PLAY_RATES = [
  ['single', 'Andar'],
  ['bahar', 'Bahar'],
  ['jodi', 'Jodi'],
  ['double', 'Double'],
  ['panel', 'Panel'],
  ['crossing', 'Crossing'],
  ['palti', 'Copy Paste'],
] as const;

// Rates are configured and stored as payout per ₹1 by the API. The admin
// shows the easier-to-read payout for a ₹10 stake and converts on save.
const RATE_DISPLAY_STAKE = 10;
const PREVIEW_STAKES = [10, 100] as const;

const formatRupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

interface RateDraft {
  minStake: string;
  maxStake: string;
  multipliers: Record<string, string>;
}

const DEFAULT_MULTIPLIERS: Record<string, number> = {
  single: 9.7,
  bahar: 9.7,
  jodi: 97,
  double: 18,
  panel: 150,
  crossing: 9.7,
  palti: 90,
};

function createDraft(config: Record<string, any> | null): RateDraft {
  const savedRates = config?.multipliers ?? config?.payoutMultipliers ?? config?.rates ?? {};
  const multipliers: Record<string, string> = {};
  for (const [type] of PLAY_RATES) {
    const saved = savedRates[type] ?? config?.[`${type}Multiplier`] ?? config?.[type] ?? DEFAULT_MULTIPLIERS[type];
    multipliers[type] = String(Number(saved) * RATE_DISPLAY_STAKE);
  }
  return {
    minStake: String(config?.minStake ?? config?.min_stake ?? 5),
    maxStake: String(config?.maxStake ?? config?.max_stake ?? 1000),
    multipliers,
  };
}

export const GameRatesPage = () => {
  const [configs, setConfigs] = useState<PlayConfig[]>([]);
  const [drafts, setDrafts] = useState<Record<string, RateDraft>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingSlug, setSavingSlug] = useState<string | null>(null);
  const [savedSlug, setSavedSlug] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await gameratesService.fetchPlayConfigs();
      setConfigs(data);
      setDrafts(Object.fromEntries(data.map((game) => [game.slug, createDraft(game.config)])));
    } catch (error: any) {
      setLoadError(error?.message || 'Failed to load game rates');
      setConfigs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const updateDraft = (slug: string, update: Partial<RateDraft>) => {
    setDrafts((current) => ({ ...current, [slug]: { ...current[slug], ...update } }));
    setSavedSlug(null);
    setErrors((current) => ({ ...current, [slug]: '' }));
  };

  const handleSave = async (game: PlayConfig) => {
    const draft = drafts[game.slug];
    const minimum = Number(draft?.minStake);
    const maximum = Number(draft?.maxStake);
    const displayedRates = Object.fromEntries(Object.entries(draft?.multipliers || {}).map(([type, value]) => [type, Number(value)]));
    if (!Number.isInteger(minimum) || minimum < 1 || !Number.isInteger(maximum) || maximum < minimum) {
      setErrors((current) => ({ ...current, [game.slug]: 'Enter a valid minimum and maximum bet.' }));
      return;
    }
    if (Object.values(displayedRates).some((rate) => !Number.isFinite(rate) || rate <= 0)) {
      setErrors((current) => ({ ...current, [game.slug]: 'Every payout rate must be greater than zero.' }));
      return;
    }

    setSavingSlug(game.slug);
    setErrors((current) => ({ ...current, [game.slug]: '' }));
    setSavedSlug(null);
    try {
      const multipliers = Object.fromEntries(Object.entries(displayedRates).map(([type, rate]) => [type, rate / RATE_DISPLAY_STAKE]));
      const config = { ...(game.config || {}), minStake: minimum, maxStake: maximum, multipliers };
      await gameratesService.savePlayConfig(game.slug, config);
      setConfigs((current) => current.map((item) => item.slug === game.slug ? { ...item, config } : item));
      setSavedSlug(game.slug);
    } catch (error: any) {
      setErrors((current) => ({ ...current, [game.slug]: error?.message || 'Failed to save rates' }));
    } finally {
      setSavingSlug(null);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-gold-bright" /><span className="ml-3 text-text-secondary">Loading game rates...</span></div>;
  }

  if (loadError) {
    return <div><h1 className="mb-6 text-2xl font-bold text-text-primary">Games Rate</h1><div className="rounded-lg border border-error bg-error/10 p-4 text-sm text-error">{loadError}</div></div>;
  }

  return (
    <div>
      <div className="mb-2 flex items-center gap-2"><SlidersHorizontal size={22} className="text-gold-bright" /><h1 className="text-2xl font-bold text-text-primary">Games Rate</h1></div>
      <p className="mb-6 text-sm text-text-muted">Set the stake limits and winning payout for every play type. Rates are shown per ₹10 bet.</p>
      {configs.length === 0 ? <div className="rounded-xl border border-border bg-card p-5 py-12 text-center text-text-muted">No games found</div> : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {configs.map((game) => {
            const draft = drafts[game.slug] || createDraft(game.config);
            const error = errors[game.slug] || '';
            return (
              <section key={game.slug} className="rounded-xl border border-border bg-card p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="min-w-0 break-words text-lg font-semibold text-text-primary">{game.name}</h2><span className="break-all text-xs text-text-muted">{game.slug}</span></div>
                <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {([['minStake', 'Minimum bet'], ['maxStake', 'Maximum bet']] as const).map(([key, label]) => (
                    <label key={key} className="text-sm text-text-secondary">{label} (₹)
                      <input type="number" min="1" step="1" value={draft[key]} onChange={(event) => updateDraft(game.slug, { [key]: event.target.value })}
                        className="mt-1 w-full rounded-lg border border-border bg-card-secondary px-3 py-2 text-text-primary" />
                    </label>
                  ))}
                </div>
                <h3 className="mb-2 text-sm font-semibold text-text-primary">Winning payout for each ₹10 bet</h3>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {PLAY_RATES.map(([type, label]) => (
                    <label key={type} className="text-sm text-text-secondary">{label} (₹)
                      <input type="number" min="0.01" step="0.01" value={draft.multipliers[type]} onChange={(event) => updateDraft(game.slug, { multipliers: { ...draft.multipliers, [type]: event.target.value } })}
                        className="mt-1 w-full rounded-lg border border-border bg-card-secondary px-3 py-2 text-text-primary" />
                    </label>
                  ))}
                </div>
                <div className="mt-5 overflow-hidden rounded-lg border border-border">
                  <div className="border-b border-border bg-card-secondary px-3 py-2">
                    <h3 className="text-sm font-semibold text-text-primary">Payout calculation preview</h3>
                    <p className="mt-1 text-xs text-text-muted">Calculated from your current edits. Net winnings = payout − stake. Payout rounds down to whole rupees.</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px] text-left text-xs">
                      <thead className="text-text-muted">
                        <tr>
                          <th className="px-3 py-2 font-medium">Play type</th>
                          <th className="px-3 py-2 text-right font-medium">Rate / ₹10</th>
                          {PREVIEW_STAKES.map((stake) => (
                            <th key={stake} className="px-3 py-2 text-right font-medium">₹{stake} bet: payout / net</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {PLAY_RATES.map(([type, label]) => {
                          const rate = Number(draft.multipliers[type]);
                          const validRate = Number.isFinite(rate) && rate > 0;
                          return (
                            <tr key={type} className="border-t border-border text-text-secondary">
                              <td className="px-3 py-2 font-medium text-text-primary">{label}</td>
                              <td className="px-3 py-2 text-right">{validRate ? formatRupees(rate) : '—'}</td>
                              {PREVIEW_STAKES.map((stake) => {
                                const payout = validRate ? Math.floor(stake * rate / RATE_DISPLAY_STAKE) : null;
                                return (
                                  <td key={stake} className="px-3 py-2 text-right">
                                    {payout === null ? '—' : `${formatRupees(payout)} / ${formatRupees(payout - stake)}`}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
                {error && <p className="mt-3 text-sm text-error">{error}</p>}
                {savedSlug === game.slug && <p className="mt-3 text-sm text-success">Rates saved. New bets will use these values.</p>}
                <div className="mt-4 flex justify-end"><Button onClick={() => void handleSave(game)} disabled={savingSlug === game.slug}>{savingSlug === game.slug ? 'Saving...' : 'Save rates'}</Button></div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default GameRatesPage;
