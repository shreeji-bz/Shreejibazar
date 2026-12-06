import { Router, Request, Response } from 'express';
import { WagersService } from '../services/wagers.service';
import { WagersRepository } from '../repositories/wagers.repository';
import { supabase } from '../../../config/database.config';

export class AdminWagersController {
  constructor(private wagersService: WagersService, private wagersRepo: WagersRepository) {}

  async getAllWagers(req: Request, res: Response) {
    try {
      const page = Math.max(1, parseInt(req.query.page as string) || 1);
      const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
      const filters: any = {};
      if (req.query.status) filters.status = req.query.status as string;
      if (req.query.resultStatus) filters.resultStatus = req.query.resultStatus as string;
      if (req.query.gameId) filters.gameId = req.query.gameId as string;
      if (req.query.roundId) filters.roundId = req.query.roundId as string;
      if (req.query.playType) filters.playType = req.query.playType as string;
      if (req.query.search) filters.search = req.query.search as string;

      let query = supabase
        .from('wagers')
        .select('*, users(name, mobile), games(name, slug), rounds(round_number, start_time, end_time)', { count: 'exact' });

      if (filters.status) query = query.eq('status', filters.status);
      if (filters.resultStatus) query = query.eq('result_status', filters.resultStatus);
      if (filters.gameId) query = query.eq('game_id', filters.gameId);
      if (filters.roundId) query = query.eq('round_id', filters.roundId);
      if (filters.playType) query = query.eq('play_type', filters.playType);
      if (filters.search) {
        const search = String(filters.search).trim().replace(/[%,()]/g, '');
        if (search) {
          const conditions = [`selection.ilike.%${search}%`];
          if (/^[0-9a-f-]{36}$/i.test(search)) conditions.push(`user_id.eq.${search}`);
          else {
            const { data: users } = await supabase
              .from('users')
              .select('id')
              .or(`name.ilike.%${search}%,mobile.ilike.%${search}%`)
              .limit(100);
            const userIds = (users || []).map((user: any) => user.id).filter(Boolean);
            if (userIds.length) conditions.push(`user_id.in.(${userIds.join(',')})`);
          }
          query = query.or(conditions.join(','));
        }
      }

      if (req.query.dateFrom) {
        const dateFrom = String(req.query.dateFrom);
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) query = query.gte('created_at', `${dateFrom}T00:00:00+05:30`);
      }
      if (req.query.dateTo) {
        const dateTo = String(req.query.dateTo);
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
          const nextDate = new Date(`${dateTo}T00:00:00+05:30`);
          nextDate.setUTCDate(nextDate.getUTCDate() + 1);
          query = query.lt('created_at', nextDate.toISOString());
        }
      }

      const from = (page - 1) * limit;
      const to = from + limit - 1;
      const { data, count, error } = await query.order('created_at', { ascending: false }).range(from, to);

      if (error) throw new Error(error.message);

      const related = (value: any) => Array.isArray(value) ? value[0] : value;
      const mapped = (data || []).map((row: any) => {
        const user = related(row.users);
        const game = related(row.games);
        const round = related(row.rounds);
        return {
          id: row.id,
          userId: row.user_id,
          userName: user?.name || 'Unknown user',
          userMobile: user?.mobile || '',
          gameId: row.game_id,
          gameName: game?.name || 'Unknown game',
          gameType: game?.slug || '',
          roundId: row.round_id,
          roundNumber: round?.round_number ?? 0,
          roundStartTime: round?.start_time ?? null,
          roundEndTime: round?.end_time ?? null,
          playType: row.play_type,
          selection: row.selection,
          palti: row.palti ?? false,
          stake: Number(row.points_staked) || 0,
          potentialPayout: Number(row.potential_payout) || 0,
          status: row.status,
          resultStatus: row.result_status,
          resultText: row.result_text ?? null,
          pointsWon: Number(row.points_won) || 0,
          pointsRefunded: Number(row.points_refunded) || 0,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
          settledAt: row.settled_at,
        };
      });

      res.json({
        success: true,
        data: mapped,
        meta: { total: count || 0, page, limit, totalPages: Math.ceil((count || 0) / limit) },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getWagerStats(req: Request, res: Response) {
    try {
      const data = await this.wagersService.getWagerStats();
      res.json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getWagerById(req: Request, res: Response) {
    try {
      const data = await this.wagersService.getWagerById(req.params.id);
      res.json({ success: true, data });
    } catch (error: any) {
      if (error.message === 'Wager not found') {
        res.status(404).json({ success: false, message: error.message });
      } else {
        res.status(500).json({ success: false, message: error.message });
      }
    }
  }

  async getWagersByRound(req: Request, res: Response) {
    try {
      const wagers = await this.wagersRepo.findByRoundId(req.params.roundId);
      res.json({ success: true, data: wagers });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async voidWager(req: Request, res: Response) {
    try {
      const data = await this.wagersService.voidWager(req.params.id, req.body.reason || '');
      res.json({ success: true, data, message: 'Wager voided successfully. Points refunded.' });
    } catch (error: any) {
      if (error.message === 'Wager not found') {
        res.status(404).json({ success: false, message: error.message });
      } else {
        res.status(400).json({ success: false, message: error.message });
      }
    }
  }

  async settleRoundWagers(req: Request, res: Response) {
    try {
      const { resultText } = req.body;
      if (!resultText) {
        return res.status(400).json({ success: false, message: 'resultText is required' });
      }

      const data = await this.wagersService.settleRound(req.params.roundId, resultText);
      res.json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
}
