import { ResultEntity } from '../entities/result.entity';
import { supabase } from '../../../config/database.config';
import { notificationDelivery } from '../../notifications/services/notification-delivery.service';

// Live Supabase has no `results` table: results are stored inline on
// rounds (rounds.result + status='result_declared'). declared_at does not
// exist either; updated_at is the declaration timestamp.
export class ResultsService {
  async getLatest(limit = 20): Promise<ResultEntity[]> {
    const { data } = await supabase
      .from('rounds')
      .select('*, games(name)')
      .eq('status', 'result_declared')
      .not('result', 'is', null)
      .order('updated_at', { ascending: false })
      .limit(limit);

    return (data || []).map(this.mapRow);
  }

  async getByGame(gameId: string, limit = 20): Promise<ResultEntity[]> {
    const { data } = await supabase
      .from('rounds')
      .select('*, games(name)')
      .eq('game_id', gameId)
      .eq('status', 'result_declared')
      .not('result', 'is', null)
      .order('updated_at', { ascending: false })
      .limit(limit);

    return (data || []).map(this.mapRow);
  }

  async getHistory(fromDate: string, toDate: string): Promise<ResultEntity[]> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate) || !/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
      throw new Error('Valid from and to dates are required');
    }
    const from = new Date(`${fromDate}T00:00:00+05:30`);
    const to = new Date(`${toDate}T00:00:00+05:30`);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) {
      throw new Error('Invalid result history date range');
    }
    const endExclusive = new Date(to.getTime() + 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from('rounds')
      .select('*, games(name)')
      .eq('status', 'result_declared')
      .not('result', 'is', null)
      .gte('start_time', from.toISOString())
      .lt('start_time', endExclusive)
      .order('start_time', { ascending: true })
      .limit(2000);
    if (error) throw new Error(error.message);
    return (data || []).map(this.mapRow);
  }

  async listAll(options: any = {}): Promise<{ data: ResultEntity[]; meta: any }> {
    let query = supabase.from('rounds').select('*, games(name)', { count: 'exact' });
    if (options.gameId) query = query.eq('game_id', options.gameId);
    if (options.roundId) query = query.eq('id', options.roundId);
    if (options.status) query = query.eq('status', options.status);
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, options.limit || 20);
    const from = (page - 1) * limit;
    const to = from + limit - 1;
    const { data, count } = await query.order('updated_at', { ascending: false }).range(from, to);
    return {
      data: (data || []).map(this.mapRow),
      meta: { total: count || 0, page, limit, totalPages: Math.ceil((count || 0) / limit) },
    };
  }

  /**
   * Jantri report: for a date range, declared results grouped by
   * (local date, game) — the per-day/per-game outcome summary the admin
   * dashboard needs.
   */
  async getReport(from?: string, to?: string): Promise<Array<{ date: string; game: string; gameName: string; count: number }>> {
    let query = supabase
      .from('rounds')
      .select('id, game_id, updated_at, games(name)')
      .eq('status', 'result_declared')
      .not('result', 'is', null)
      .limit(2000);
    if (from) query = query.gte('updated_at', from);
    if (to) query = query.lte('updated_at', to);
    const { data } = await query;
    const buckets = new Map<string, { date: string; game: string; gameName: string; count: number }>();
    for (const row of (data || []) as any[]) {
      const iso: string = row.updated_at || '';
      const local = new Date(iso);
      const date = local.toLocaleDateString('en-CA'); // YYYY-MM-DD local
      const key = `${date}|${row.game_id}`;
      const existing = buckets.get(key);
      if (existing) existing.count += 1;
      else buckets.set(key, { date, game: row.game_id, gameName: row.games?.name || '', count: 1 });
    }
    return Array.from(buckets.values()).sort((a, b) =>
      a.date === b.date ? a.gameName.localeCompare(b.gameName) : a.date < b.date ? 1 : -1,
    );
  }

  async getJantri(gameId: string, date: string) {
    if (!gameId || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00+05:30`))) {
      throw new Error('A valid game and date are required');
    }
    const from = new Date(`${date}T00:00:00+05:30`).toISOString();
    const to = new Date(Date.parse(from) + 24 * 60 * 60 * 1000).toISOString();
    const { data: rounds, error: roundsError } = await supabase
      .from('rounds')
      .select('id, status, result, round_number, start_time')
      .eq('game_id', gameId)
      .gte('start_time', from)
      .lt('start_time', to)
      .order('start_time', { ascending: true });
    if (roundsError) throw new Error(roundsError.message);

    const roundIds = (rounds || []).map((round: any) => round.id);
    const { data: wagers, error: wagersError } = roundIds.length
      ? await supabase.from('wagers').select('play_type,selection,haruf_position,palti,points_staked,potential_payout,points_won,status,round_id').in('round_id', roundIds)
      : { data: [], error: null };
    if (wagersError) throw new Error(wagersError.message);

    const selectedRounds = rounds || [];
    const declared = [...selectedRounds].reverse().find((round: any) => round.status === 'result_declared' && round.result);
    const result = String((declared as any)?.result || '');
    const digits = result.replace(/[^0-9]/g, '');
    const { data: andarSetting } = await supabase.from('settings').select('value').eq('key', 'andar_position').maybeSingle();
    const andarUsesLastDigit = andarSetting?.value === 'last';
    const createCells = (size: number) => Array.from({ length: size }, (_, index) => ({
      selection: String(index).padStart(size === 10 ? 1 : size === 100 ? 2 : 3, '0'),
      betCount: 0,
      stake: 0,
      payout: 0,
    }));
    const andar = createCells(10);
    const bahar = createCells(10);
    const jodi = createCells(100);
    const panel = createCells(1000);
    let totalBets = 0;
    let totalWinnings = 0;
    for (const wager of (wagers || []) as any[]) {
      if (['void', 'cancelled'].includes(wager.status)) continue;
      const stake = Number(wager.points_staked || 0);
      const payout = Number(wager.points_won || 0);
      totalBets += stake;
      totalWinnings += payout;
      const type = String(wager.play_type || '');
      const selection = String(wager.selection || '');
      let bucket: any[] | null = null;
      if ((type === 'single' || type === 'bahar') && /^\d$/.test(selection)) {
        bucket = wager.haruf_position === 'last' ? bahar : andar;
      } else if ((type === 'jodi' || type === 'double') && /^\d{2}$/.test(selection)) {
        bucket = jodi;
      } else if (/^\d{3}$/.test(selection) && ['panel', 'crossing', 'palti'].includes(type)) {
        bucket = panel;
      }
      if (bucket) {
        const cell = bucket[Number(selection)];
        cell.betCount += 1;
        cell.stake += stake;
        cell.payout += payout;
      }
    }
    const roundStatus = selectedRounds.length === 0 ? 'no_market' :
      declared ? 'result_declared' : selectedRounds[0].status;
    const { data: game } = await supabase.from('games').select('name').eq('id', gameId).maybeSingle();
    return {
      gameId,
      gameName: game?.name || 'Market',
      date,
      status: roundStatus,
      result,
      andarResult: digits ? (andarUsesLastDigit ? digits[digits.length - 1] : digits[0]) : null,
      baharResult: digits ? (andarUsesLastDigit ? digits[0] : digits[digits.length - 1]) : null,
      totalBets,
      totalWinnings,
      net: totalBets - totalWinnings,
      andar,
      bahar,
      jodi,
      panel,
      rounds: selectedRounds.map((round: any) => ({
        roundId: round.id,
        roundNumber: round.round_number,
        status: round.status,
        result: round.result,
      })),
    };
  }

  async getByRound(roundId: string): Promise<ResultEntity | null> {
    const { data } = await supabase
      .from('rounds')
      .select('*, games(name)')
      .eq('id', roundId)
      .single();

    return data ? this.mapRow(data) : null;
  }

  // Game-scoped declare: find the game's open round (latest start_time) and
  // mark it result_declared; if none exists, insert one so every market
  // accumulates its own result history (rounds table, no results table live).
  async declareByGame(gameId: string, result: string, adminId?: string): Promise<any> {
    const { data: game } = await supabase.from('games').select('id, slug, name, opening_time, closing_time, result_time').eq('id', gameId).single();
    if (!game) throw new Error('Game not found');

    const now = new Date();
    const date = new Date(now.getTime() + 330 * 60000).toISOString().slice(0, 10);
    const scheduledTime = (time: string) => {
      const stamp = new Date(`${date}T${time}+05:30`).getTime();
      if (!Number.isFinite(stamp)) throw new Error('Set valid opening and closing times for this market');
      return stamp;
    };
    const day = 86400000;
    let start = scheduledTime(game.opening_time);
    if (start > now.getTime()) start -= day;
    let end = scheduledTime(game.closing_time);
    if (end - start >= day) end -= day;
    if (end <= start) end += day;
    const marketDate = new Date(start + 330 * 60000).toISOString().slice(0, 10);
    const midnight = new Date(`${marketDate}T00:00:00+05:30`).getTime();
    const { data: candidates, error: lookupError } = await supabase.from('rounds')
      .select('id,status,result').eq('game_id', gameId)
      .gte('start_time', new Date(midnight).toISOString())
      .lt('start_time', new Date(midnight + day).toISOString())
      .limit(2);
    if (lookupError) throw new Error(lookupError.message);
    if ((candidates?.length ?? 0) > 1) throw new Error('Select the specific round to declare its result');
    const openRound = candidates?.[0];
    if (openRound && !['open','closed','pending','result_declared'].includes(openRound.status)) {
      throw new Error('This round cannot be declared');
    }

    let roundId: string;
    let created = false;
    if (openRound) {
      roundId = openRound.id;
      const { error } = await supabase
        .from('rounds')
        .update({ status: 'result_declared', result, updated_at: new Date().toISOString() })
        .eq('id', roundId);
      if (error) throw new Error(error.message);
    } else {
      const { data: record, error } = await supabase
        .from('rounds')
        .insert({
          game_id: gameId,
          round_number: String(start),
          start_time: new Date(start).toISOString(),
          end_time: new Date(end).toISOString(),
          status: 'result_declared',
          result,
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();
      if (error || !record) throw new Error(error ? error.message : 'Failed to create round');
      roundId = record.id;
      created = true;
    }

    const { io } = require('../../../config/websocket.config');
    if (io) {
      io.to(`game:${gameId}`).emit('result:declared', {
        gameId,
        roundId,
        result,
        declaredAt: new Date().toISOString(),
      });
    }

    if (openRound?.status !== 'result_declared') {
      void notificationDelivery.sendResult(roundId, game.name || game.slug || 'Market', result)
        .catch((error) => console.error('Result notification delivery failed:', error));
    }

    return { gameId, roundId, result, created, adminId };
  }

  async declareResult(roundId: string, result: string, adminId?: string): Promise<any> {
    const { data: round } = await supabase.from('rounds').select('id, game_id, status, games(name)').eq('id', roundId).single();
    if (!round) throw new Error('Round not found');

    const { error } = await supabase
      .from('rounds')
      .update({ status: 'result_declared', result, updated_at: new Date().toISOString() })
      .eq('id', roundId);
    if (error) throw new Error(error.message);

    const { io } = require('../../../config/websocket.config');
    if (io) {
      io.to(`game:${round.game_id}`).emit('result:declared', { gameId: round.game_id, roundId, result });
    }

    if (round.status !== 'result_declared') {
      void notificationDelivery.sendResult(roundId, (round as any).games?.name || 'Market', result)
        .catch((error) => console.error('Result notification delivery failed:', error));
    }

    return { roundId, result, adminId };
  }

  private mapRow(row: any): ResultEntity {
    return {
      id: row.id,
      roundId: row.id,
      gameId: row.game_id,
      gameName: row.games?.name || 'Unknown',
      roundNumber: row.round_number,
      result: row.result,
      status: row.status,
      startTime: row.start_time,
      endTime: row.end_time,
      resultTime: row.start_time || row.updated_at,
      declaredAt: row.updated_at,
      createdAt: row.created_at,
    };
  }
}
