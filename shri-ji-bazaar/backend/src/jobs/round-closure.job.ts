import { RoundsRepository } from '../modules/rounds/repositories/rounds.repository';

/** Persist market closure as soon as each game's configured closing time passes.
 * Round end_time values already account for overnight schedules and are stored
 * as UTC instants calculated from the game's Asia/Kolkata schedule. */
export function startRoundClosureJob(checkIntervalMs = 30_000): void {
  const repository = new RoundsRepository();

  const tick = async () => {
    try {
      const closed = await repository.closeExpiredOpenRounds();
      if (closed > 0) console.log(`[round-closure] closed ${closed} expired market round(s)`);
    } catch (error: any) {
      console.error('[round-closure] pass failed:', error?.message || error);
    }
  };

  void tick();
  const timer = setInterval(() => void tick(), checkIntervalMs);
  (timer as any).unref?.();
  console.log(`[round-closure] job started (check every ${checkIntervalMs / 1000}s)`);
}
