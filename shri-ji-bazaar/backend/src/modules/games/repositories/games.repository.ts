import { GameEntity } from '../entities/game.entity';
import { supabase } from '../../../config/database.config';

export class GameRepository {
  async findById(id: string): Promise<GameEntity | null> {
    const { data } = await supabase.from('games').select('*').eq('id', id).is('deleted_at', null).maybeSingle();
    return data ? this.mapRow(data) : null;
  }

  async findBySlug(slug: string): Promise<GameEntity | null> {
    // maybeSingle (not single): a not-yet-existing slug returns null instead
    // of a PostgREST error — that error was what made every "Add Game" fail.
    const { data } = await supabase.from('games').select('*').eq('slug', slug).is('deleted_at', null).maybeSingle();
    return data ? this.mapRow(data) : null;
  }

  async findAll(options: any = {}): Promise<{ data: GameEntity[]; meta: any }> {
    let query = supabase.from('games').select('*', { count: 'exact' }).is('deleted_at', null);

    if (options.search) {
      query = query.or(`name.ilike.%${options.search}%,slug.ilike.%${options.search}%`);
    }
    if (options.status) query = query.eq('status', options.status);
    if (options.popular) query = query.eq('is_popular', true);

    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, options.limit || 20);
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const { data, count } = await query.order('sort_order').order('name').range(from, to);

    return {
      data: (data || []).map(this.mapRow),
      meta: { total: count || 0, page, limit, totalPages: Math.ceil((count || 0) / limit) },
    };
  }

  async findPopular(): Promise<GameEntity[]> {
    const { data } = await supabase.from('games').select('*').eq('status', 'active').eq('is_popular', true).is('deleted_at', null).order('sort_order');
    return (data || []).map(this.mapRow);
  }

  async findRecent(limit = 10): Promise<GameEntity[]> {
    const { data } = await supabase
      .from('games')
      .select('*')
      .eq('status', 'active')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(limit);
    return (data || []).map(this.mapRow);
  }

  async create(data: Partial<GameEntity>): Promise<GameEntity> {
    // The live games table has NOT NULL time columns, so default any that the
    // admin omits rather than failing the whole create.
    const { data: record, error } = await supabase.from('games').insert({
      name: data.name,
      slug: data.slug,
      description: data.description || '',
      image: data.image || '',
      opening_time: data.openingTime || '06:00:00',
      closing_time: data.closingTime || data.resultTime || '06:30:00',
      result_time: data.resultTime || '06:35:00',
      status: data.status || 'active',
      is_popular: data.isPopular || false,
      sort_order: data.sortOrder || 0,
    }).select().single();

    if (error) throw new Error(error.message);

    if (!record) throw new Error('Failed to create game');
    return this.mapRow(record);
  }

  async update(id: string, data: Partial<GameEntity>): Promise<GameEntity> {
    const updateData: any = {};
    if (data.name) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.image !== undefined) updateData.image = data.image;
    if (data.openingTime) updateData.opening_time = data.openingTime;
    if (data.closingTime) updateData.closing_time = data.closingTime;
    if (data.resultTime) updateData.result_time = data.resultTime;
    if (data.status) updateData.status = data.status;
    if (data.isPopular !== undefined) updateData.is_popular = data.isPopular;
    if (data.sortOrder !== undefined) updateData.sort_order = data.sortOrder;
    updateData.updated_at = new Date().toISOString();

    const { data: record, error } = await supabase.from('games').update(updateData).eq('id', id).select().single();
    if (error) throw new Error(error.message);
    if (!record) throw new Error('Game not found after update');
    if (data.openingTime !== undefined || data.closingTime !== undefined) {
      await this.refreshUnbetRoundTimes(id, record.opening_time, record.closing_time);
    }
    return this.mapRow(record);
  }

  private async refreshUnbetRoundTimes(gameId: string, openingTime: string, closingTime: string) {
    const opening = this.parseTime(openingTime);
    const closing = this.parseTime(closingTime);
    if (opening == null || closing == null || opening === closing) return;
    const today = this.istDate(new Date());
    const yesterday = this.shiftDate(today, -1);
    const from = new Date(`${yesterday}T00:00:00+05:30`).toISOString();
    const { data: rounds, error } = await supabase
      .from('rounds')
      .select('id,start_time')
      .eq('game_id', gameId)
      .in('status', ['open', 'pending'])
      .gte('start_time', from)
      .limit(100);
    if (error) throw new Error(`Game time saved, but scheduled rounds could not be loaded: ${error.message}`);
    if (!rounds?.length) return;

    const roundIds = rounds.map((round: any) => round.id);
    const { data: wagers, error: wagerError } = await supabase
      .from('wagers')
      .select('round_id')
      .in('round_id', roundIds);
    if (wagerError) throw new Error(`Game time saved, but existing wagers could not be checked: ${wagerError.message}`);
    const roundsWithBets = new Set((wagers || []).map((wager: any) => wager.round_id));

    for (const round of rounds as any[]) {
      if (roundsWithBets.has(round.id)) continue;
      const startDate = this.istDate(new Date(round.start_time));
      const endDate = opening > closing ? this.shiftDate(startDate, 1) : startDate;
      const start = this.scheduleTimestamp(startDate, opening);
      const end = this.scheduleTimestamp(endDate, closing);
      const { error: updateError } = await supabase.from('rounds')
        .update({ start_time: start, end_time: end, updated_at: new Date().toISOString() })
        .eq('id', round.id);
      if (updateError) throw new Error(`Game time saved, but a scheduled round could not be updated: ${updateError.message}`);
    }
  }

  private parseTime(value: string): number | null {
    const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(value || '').trim());
    if (!match) return null;
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (hour > 23 || minute > 59) return null;
    return hour * 60 + minute;
  }

  private istDate(date: Date): string {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(date);
    const part = (type: string) => parts.find((item) => item.type === type)?.value || '';
    return `${part('year')}-${part('month')}-${part('day')}`;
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

  async delete(id: string): Promise<void> {
    const { data, error } = await supabase.from('games')
      .update({ status: 'inactive', deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('id', id)
      .is('deleted_at', null)
      .select('id')
      .maybeSingle();
    if (error) throw new Error(`Failed to delete game: ${error.message}`);
    if (!data) throw new Error('Game not found or already deleted');
  }

  async latestDeclaredResultsForGames(ids: string[]): Promise<Map<string, { result: string; at: string }>> {
    const out = new Map<string, { result: string; at: string }>();
    if (!ids.length) return out;
    const { data } = await supabase
      .from('rounds')
      .select('id, game_id, result, updated_at')
      .in('game_id', ids)
      .eq('status', 'result_declared')
      .not('result', 'is', null)
      .order('updated_at', { ascending: false })
      .limit(200);
    for (const row of data || []) {
      if (!out.has(row.game_id)) out.set(row.game_id, { result: row.result, at: row.updated_at });
    }
    return out;
  }

  async playConfigsForSlugs(slugs: string[]): Promise<Map<string, any>> {
    const out = new Map<string, any>();
    if (!slugs.length) return out;
    const keys = slugs.map((s) => `play_config.${s}`);
    const { data } = await supabase.from('settings').select('key, value').in('key', keys);
    for (const row of data || []) {
      const slug = row.key.replace('play_config.', '');
      let parsed: any = row.value;
      if (typeof row.value === 'string') {
        try { parsed = JSON.parse(row.value); } catch { parsed = {}; }
      }
      out.set(slug, parsed && typeof parsed === 'object' ? parsed : {});
    }
    return out;
  }


  /** Every game + its play config (admin "Games Rate" read). */
  async allPlayConfigs(): Promise<Array<{ slug: string; name: string; status: string; config: any }>> {
    const { data: games, error } = await supabase.from('games').select('id, slug, name, status').is('deleted_at', null).order('sort_order');
    if (error) throw new Error(`Failed to load game configurations: ${error.message}`);
    const configs = await this.playConfigsForSlugs((games || []).map((g) => g.slug));
    return (games || []).map((g) => ({
      slug: g.slug,
      name: g.name,
      status: g.status,
      config: configs.get(g.slug) ?? null,
    }));
  }

  /** Save (upsert) one game's play config (admin "Games Rate" write). */
  async savePlayConfig(slug: string, config: any): Promise<{ slug: string; config: any }> {
    await this.findBySlug(slug); // 404-equivalent: verify the game exists
    if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('Game rate settings must be an object');
    const minimum = Number(config.minStake ?? config.min_stake ?? 5);
    const maximum = Number(config.maxStake ?? config.max_stake ?? 1000);
    if (!Number.isInteger(minimum) || minimum < 1 || !Number.isInteger(maximum) || maximum < minimum) {
      throw new Error('Enter a valid minimum and maximum bet');
    }
    const rates = config.multipliers ?? config.payoutMultipliers ?? config.rates ?? {};
    if (!rates || typeof rates !== 'object' || Array.isArray(rates) || Object.entries(rates).some(([type, value]) =>
      !['single', 'bahar', 'jodi', 'double', 'panel', 'crossing', 'palti'].includes(type) || !Number.isFinite(Number(value)) || Number(value) <= 0
    )) {
      throw new Error('Each game payout rate must be a positive number');
    }
    config = { ...config, minStake: minimum, maxStake: maximum, multipliers: rates };
    const { error } = await supabase
      .from('settings')
      .upsert({
        key: `play_config.${slug}`,
        value: typeof config === 'string' ? config : JSON.stringify(config),
        updated_at: new Date().toISOString(),
      }, { onConflict: 'key' });
    if (error) throw new Error(error.message);
    return { slug, config };
  }

  async toggleStatus(id: string, status: 'active' | 'inactive' | 'maintenance'): Promise<GameEntity> {
    const { data: record } = await supabase
      .from('games')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();
    if (!record) throw new Error('Game not found');
    return this.mapRow(record);
  }

  private mapRow(row: any): GameEntity {
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      image: row.image,
      openingTime: row.opening_time,
      closingTime: row.closing_time,
      resultTime: row.result_time,
      status: row.status,
      isPopular: row.is_popular,
      sortOrder: row.sort_order,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
