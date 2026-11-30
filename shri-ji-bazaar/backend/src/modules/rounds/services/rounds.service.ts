import { RoundsRepository } from '../repositories/rounds.repository';
import { supabase } from '../../../config/database.config';
import { RoundEntity } from '../entities/round.entity';
import { notificationDelivery } from '../../notifications/services/notification-delivery.service';

export class RoundsService {
  /**
   * Optional settle callback injected by the composition root so that
   * declaring a result also settles the round's wagers, without the rounds
   * module importing the wagers module (which would be a circular dep).
   */
  private settleRoundFn?: (roundId: string, result: string) => Promise<unknown>;

  constructor(private roundsRepo: RoundsRepository) {}

  setSettleRound(fn: (roundId: string, result: string) => Promise<unknown>) {
    this.settleRoundFn = fn;
  }

  async getUpcoming(gameId?: string, date?: string) {
    return this.roundsRepo.findUpcoming(gameId, date);
  }

  /**
   * Multi-card LIVE MARKET feed: every round currently running on an active
   * game, each stamped with that game's most recent declared result ("Last
   * Result: 09") and its open/close/result schedule. The client renders one
   * card per row with a live "Time Left" countdown to end_time.
   */
  async getLive(limit = 20) {
    const [rounds, lastResults] = await Promise.all([
      this.roundsRepo.findLive(limit),
      this.roundsRepo.lastResultByGame(),
    ]);
    return rounds.map((r) => {
      const anyR = r as any;
      return {
        ...anyR,
        lastResult: lastResults[r.gameId]?.result ?? null,
        lastResultAt: lastResults[r.gameId]?.at ?? null,
      };
    });
  }

  async getResults(gameId?: string, limit = 20) {
    // Round rows; enrich with the game's schedule so the LAST RESULTS cards
    // can show Open/Close time + the declared value without a second call.
    const rounds = await this.roundsRepo.getLatestResults(gameId, limit);
    return (rounds as any[]).map((r) => ({
      ...r,
      open_time: r.openTime ?? null,
      close_time: r.closeTime ?? null,
    }));
  }

  async getByGameId(gameId: string, options: any) {
    return this.roundsRepo.findByGameId(gameId, options);
  }

  async getActive(gameId?: string) {
    const activeRound = await this.roundsRepo.findActive(gameId);
    if (activeRound || !gameId) return activeRound;

    // Game schedules are also the source of truth for today's playable
    // window. If an admin has not pre-created a round, create the scheduled
    // round on first access so the game screen and wager API agree.
    await this.ensureScheduledRound(gameId);
    return this.roundsRepo.findActive(gameId);
  }

  private async ensureScheduledRound(gameId: string): Promise<void> {
    const { data: game } = await supabase
      .from('games')
      .select('opening_time, closing_time, result_time, status')
      .eq('id', gameId)
      .single();
    if (!game || game.status !== 'active') return;

    const opening = this.parseScheduleMinutes(game.opening_time);
    const closing = this.parseScheduleMinutes(game.closing_time);
    if (opening == null || closing == null || opening === closing) return;

    // Schedules use India local time (the same time zone used by the admin
    // game form), while timestamps in rounds are stored as UTC.
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const part = (type: string) => parts.find((item) => item.type === type)?.value || '';
    const today = `${part('year')}-${part('month')}-${part('day')}`;
    const currentMinute = Number(part('hour')) * 60 + Number(part('minute'));
    const overnight = opening > closing;
    const isOpen = overnight
      ? currentMinute >= opening || currentMinute < closing
      : currentMinute >= opening && currentMinute < closing;
    if (!isOpen) return;

    const startDate = overnight && currentMinute < closing ? this.shiftDate(today, -1) : today;
    const endDate = overnight ? this.shiftDate(startDate, 1) : startDate;
    const startTime = this.scheduleTimestamp(startDate, opening);
    const endTime = this.scheduleTimestamp(endDate, closing);
    await this.roundsRepo.ensureRoundForDate(gameId, startTime, endTime);
  }

  private parseScheduleMinutes(value: unknown): number | null {
    const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(value || '').trim());
    if (!match) return null;
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (hour > 23 || minute > 59) return null;
    return hour * 60 + minute;
  }

  private shiftDate(date: string, days: number): string {
    const shifted = new Date(`${date}T00:00:00Z`);
    shifted.setUTCDate(shifted.getUTCDate() + days);
    return shifted.toISOString().slice(0, 10);
  }

  private scheduleTimestamp(date: string, minutes: number): string {
    const hour = Math.floor(minutes / 60).toString().padStart(2, '0');
    const minute = (minutes % 60).toString().padStart(2, '0');
    return new Date(`${date}T${hour}:${minute}:00+05:30`).toISOString();
  }

  async saveResult(roundId: string, result: string) {
    const round = await this.roundsRepo.findById(roundId);
    if (!round) throw new Error('Round not found');
    const updated = await this.roundsRepo.updateStatus(roundId, round.status, result);
    return updated;
  }

  async declareResult(roundId: string, result: string, adminId?: string) {
    const round = await this.roundsRepo.findById(roundId);
    if (!round) throw new Error('Round not found');

    // No `results` table in live Supabase; the result is stored inline on the
    // round (rounds.result) and status moves to result_declared.
    const updated = await this.roundsRepo.updateStatus(roundId, 'result_declared', result);

    // Settle this round's open wagers against the result so winners are paid.
    if (this.settleRoundFn) {
      try {
        await this.settleRoundFn(roundId, result);
      } catch (e) {
        // Settlement should never block result declaration from being recorded.
        console.error(`Rounds: auto-settlement failed for round ${roundId}:`, e);
      }
    }

    // Date-wise auto-advance: open tomorrow's round for this game.
    try {
      await this.ensureNextDayRound(round);
    } catch (e) {
      console.error(`Rounds: next-day round generation failed for round ${roundId}:`, e);
    }

    const { io } = require('../../../config/websocket.config');
    if (io) {
      io.to(`game:${round.gameId}`).emit('result:declared', {
        gameId: round.gameId,
        roundId,
        result,
        declaredAt: new Date().toISOString(),
      });
    }

    if (round.status !== 'result_declared') {
      const { data: game } = await supabase.from('games').select('name').eq('id', round.gameId).maybeSingle();
      void notificationDelivery.sendResult(roundId, game?.name || 'Market', result)
        .catch((error) => console.error('Result notification delivery failed:', error));
    }

    return updated;
  }

  /**
   * When a round's result is declared, make sure the next day's market for the
   * same game is open and playable. Reads the game's schedule (opening_time /
   * result_time) and creates a new 'open' round one day later.
   */
  private async ensureNextDayRound(round: RoundEntity): Promise<RoundEntity | null> {
    const { data: game } = await supabase
      .from('games')
      .select('opening_time, closing_time')
      .eq('id', round.gameId)
      .single();
    if (!game?.opening_time || !game.closing_time) return null;
    const opening = this.parseScheduleMinutes(game.opening_time);
    const closing = this.parseScheduleMinutes(game.closing_time);
    if (opening == null || closing == null || opening === closing) return null;

    const localDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date(round.startTime));
    const startDate = this.shiftDate(localDate, 1);
    const endDate = opening > closing ? this.shiftDate(startDate, 1) : startDate;
    const startTime = this.scheduleTimestamp(startDate, opening);
    const endTime = this.scheduleTimestamp(endDate, closing);
    return this.roundsRepo.ensureRoundForDate(round.gameId, startTime, endTime);
  }

  async autoDeclareClosedRounds(): Promise<number> {
    // Find all closed rounds that have a pre-saved result but aren't yet declared
    const closedRounds = await this.roundsRepo.findAutoDeclarable();
    let count = 0;
    for (const round of closedRounds) {
      if (round.result) {
        try {
          await this.declareResult(round.id, round.result);
          count++;
        } catch {
          // Skip failed auto-declarations; they'll be retried next run
        }
      }
    }
    return count;
  }

  async listAll(options: any = {}) {
    return this.roundsRepo.findAll(options);
  }

  async getRoundById(id: string) {
    const round = await this.roundsRepo.findById(id);
    if (!round) throw new Error('Round not found');
    return round;
  }

  async updateRound(id: string, data: any) {
    return this.roundsRepo.updateRound(id, data);
  }

  async createRound(data: { gameId: string; date?: string }) {
    if (!data.gameId) throw new Error('Game is required');
    const { data: game, error } = await supabase.from('games')
      .select('opening_time, closing_time, result_time').eq('id', data.gameId).single();
    if (error || !game) throw new Error('Game not found');

    const date = data.date || new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date());
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('A valid market date is required');
    const opening = this.parseScheduleMinutes(game.opening_time);
    const closing = this.parseScheduleMinutes(game.closing_time);
    if (opening == null || closing == null || opening === closing) throw new Error('Configure valid opening and closing times on the game first');
    const startTime = this.scheduleTimestamp(date, opening);
    const endTime = this.scheduleTimestamp(opening > closing ? this.shiftDate(date, 1) : date, closing);
    // There is one market round per game and market date. Reuse an existing
    // round even if its stored start differs from the latest configured time.
    const existingForDate = await this.roundsRepo.findByGameId(data.gameId, { date, page: 1, limit: 100 });
    if (existingForDate.data.length > 0) return existingForDate.data[0];
    const existing = await this.roundsRepo.findByGameAndStart(data.gameId, startTime);
    if (existing) return existing;

    return this.roundsRepo.create({
      gameId: data.gameId,
      roundNumber: new Date(startTime).getTime(),
      startTime,
      endTime,
      status: 'open',
    });
  }
}
