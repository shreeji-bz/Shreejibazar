import { Request, Response } from 'express';
import { ReferralsService } from '../services/referrals.service';

export class ReferralsController {
  constructor(private referralsService: ReferralsService, private router: any, private isAdmin = false) {
    this.initializeRoutes();
  }

  initializeRoutes() {
    if (this.isAdmin) {
      this.router.get('/', this.getAllReferrals.bind(this));
      return;
    }
    this.router.get('/stats', this.getStats.bind(this));
    this.router.get('/list', this.getList.bind(this));
    this.router.post('/apply', this.applyReferral.bind(this));
  }

  async getAllReferrals(req: Request, res: Response) {
    try {
      if (!(req as any).admin) {
        res.status(403).json({ success: false, message: 'Admin access required' });
        return;
      }
      const page = Math.max(1, parseInt(req.query.page as string) || 1);
      const limit = Math.min(100, parseInt(req.query.limit as string) || 50);
      const data = await this.referralsService.getAllReferrals(page, limit);
      res.json({ success: true, data, total: data.length, page, limit, totalPages: Math.ceil(data.length / limit) });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getStats(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.id;
      const data = await this.referralsService.getStats(userId);
      res.json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getList(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.id;
      const data = await this.referralsService.getList(userId);
      res.json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async applyReferral(req: Request, res: Response) {
    try {
      const { referralCode } = req.body;
      const userId = (req as any).user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }
      const data = await this.referralsService.applyReferral(userId, referralCode);
      res.json({ success: true, data });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }
}
