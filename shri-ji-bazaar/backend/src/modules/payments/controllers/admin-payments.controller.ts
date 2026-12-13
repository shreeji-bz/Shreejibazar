import { supabase } from '../../../config/database.config';
import { Request, Response } from 'express';
import { PaymentsService } from '../services/payments.service';
import { randomUUID } from 'crypto';
import { bannerImageUpload } from '../../banners/banner-upload.middleware';

export class AdminPaymentsController {
  constructor(private paymentsService: PaymentsService, private router: any) {
    this.initializeRoutes();
  }

  initializeRoutes() {
    this.router.get('/', this.getAllPayments.bind(this));
    this.router.get('/deposit-summary', async (req: Request, res: Response) => {
      try {
        const days = await this.paymentsService.depositSummary(
          req.query.from as string, req.query.to as string, req.query.methods as string,
        );
        res.json({ success: true, days });
      } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
      }
    });
    this.router.post('/wallet-entry', async (req: Request, res: Response) => {
      const { userId, kind, amount, reason, requestId } = req.body;
      if (!req.admin || !Number.isSafeInteger(amount) || amount < 1 || !['deposit','withdrawal'].includes(kind) || typeof reason !== 'string' || !reason.trim() || !requestId || !userId) {
        res.status(400).json({ success: false, message: 'Invalid wallet entry' });
        return;
      }
      try {
        const { data, error } = await supabase.rpc('admin_wallet_payment', {
          p_id: requestId, p_user: userId, p_admin: req.admin.id, p_kind: kind, p_amount: amount, p_reason: reason.trim(),
        });
        if (error) throw new Error(error.message);
        res.json({ success: true, data });
      } catch (e) { res.status(400).json({ success: false, message: (e as Error).message }); }
    });
    this.router.get('/stats', this.getStats.bind(this));
    this.router.get('/pending/deposits', this.getPendingDeposits.bind(this));
    this.router.get('/pending/withdrawals', this.getPendingWithdrawals.bind(this));
    this.router.get('/withdrawals', this.getWithdrawalRequests.bind(this));
    this.router.post('/withdrawals/:id/expire', this.expireWithdrawal.bind(this));
    this.router.get('/:id', this.getPaymentById.bind(this));
    this.router.post('/:id/approve', this.approvePayment.bind(this));
    this.router.post('/:id/reject', this.rejectPayment.bind(this));
    this.router.post('/:id/complete-withdrawal', bannerImageUpload.single('proof_image'), this.completeWithdrawal.bind(this));
    this.router.post('/:id/revert', this.revertPayment.bind(this));
  }

  /**
   * Withdrawal-requests queue for the admin panel: every withdrawal request
   * with user details, payment details, request time, and the user's CURRENT
   * wallet balance + reservation. `status` filter defaults to 'pending'.
   */
  async getWithdrawalRequests(req: Request, res: Response) {
    try {
      const status = (req.query.status as string) || 'pending';
      const limit = Math.max(1, Math.min(200, parseInt(req.query.limit as string) || 50));
      const page = Math.max(1, parseInt(req.query.page as string) || 1);
      const methods = String(req.query.methods || '').split(',').filter(Boolean);
      const result = await this.paymentsService.getWithdrawalRequests(status, limit, page, methods);
      res.json({ success: true, ...result, count: result.data.length });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async expireWithdrawal(req: Request, res: Response) {
    if (!req.admin) return res.status(401).json({ success: false, message: 'Admin required' });
    try {
      await this.paymentsService.expireWithdrawal(req.params.id, req.admin.id, req.body?.status);
      res.json({ success: true });
    } catch (error: any) {
      res.status(409).json({ success: false, message: error.message });
    }
  }

  async getPendingDeposits(req: Request, res: Response) {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const data = await this.paymentsService.getPendingDeposits(limit);
      res.json({ success: true, data, count: data.length });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getPendingWithdrawals(req: Request, res: Response) {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const data = await this.paymentsService.getPendingWithdrawals(limit);
      res.json({ success: true, data, count: data.length });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getAllPayments(req: Request, res: Response) {
    try {
      const page = Math.max(1, parseInt(req.query.page as string) || 1);
      const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
      const type = req.query.type as string | undefined;
      const status = req.query.status as string | undefined;
      const methods = req.query.methods as string | undefined;
      const dateFrom = (req.query.dateFrom || req.query.from) as string | undefined;
      const dateTo = (req.query.dateTo || req.query.to) as string | undefined;
      const search = req.query.search as string | undefined;

      const result = await this.paymentsService.getAllPayments({ page, limit, type, status, dateFrom, dateTo, search, methods });
      res.json({
        success: true,
        data: result.data,
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: Math.ceil(result.total / result.limit),
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async approvePayment(req: Request, res: Response) {
    try {
      const adminNotes = req.body.adminNotes ?? req.body.adminNote;
      const payment = await this.paymentsService.getPaymentById(req.params.id);
      if (!payment) {
        return res.status(404).json({ success: false, message: 'Payment not found' });
      }

      if (payment.type === 'withdrawal') {
        const updated = await this.paymentsService.approveWithdrawal(req.params.id, req.admin!.id, adminNotes);
        res.json({ success: true, data: updated, message: 'Withdrawal approved successfully' });
      } else {
        const updated = await this.paymentsService.approveDeposit(req.params.id, req.admin!.id, adminNotes);
        res.json({ success: true, data: updated, message: 'Payment approved successfully' });
      }
    } catch (error: any) {
      const statusCode = error.message === 'Payment not found' ? 404 : 400;
      res.status(statusCode).json({ success: false, message: error.message });
    }
  }

  async rejectPayment(req: Request, res: Response) {
    try {
      // Reason is optional: withdrawals (the admin-approved flow) may be
      // rejected without one; the user is still notified.
      const adminNotes = req.body.adminNotes ?? req.body.adminNote ?? '';
      const payment = await this.paymentsService.rejectPayment(req.params.id, req.admin!.id, adminNotes || undefined);
      res.json({ success: true, data: payment, message: 'Payment rejected' });
    } catch (error: any) {
      const statusCode = error.message === 'Payment not found' ? 404 : 400;
      res.status(statusCode).json({ success: false, message: error.message });
    }
  }

  /** Record proof only after an administrator has manually sent the payout. */
  async completeWithdrawal(req: Request, res: Response) {
    let uploadedPath: string | null = null;
    try {
      const file = (req as any).file as any;
      if (file) {
        const extensionByMime: Record<string, string> = {
          'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
        };
        const extension = extensionByMime[file.mimetype];
        if (!extension) return res.status(400).json({ success: false, message: 'Upload a JPG, PNG, WebP, or GIF proof image' });
        uploadedPath = `${req.params.id}/${randomUUID()}.${extension}`;
        const { error } = await supabase.storage.from('withdrawal-settlement-proofs').upload(uploadedPath, file.buffer, {
          contentType: file.mimetype, cacheControl: '300', upsert: false,
        });
        if (error) throw new Error(`Could not upload settlement proof: ${error.message}`);
      }

      const payment = await this.paymentsService.completeWithdrawal(
        req.params.id,
        req.admin!.id,
        req.body.utrNumber,
        uploadedPath || undefined,
        req.body.adminNotes ?? req.body.adminNote,
      );
      return res.json({ success: true, data: payment, message: 'Withdrawal marked paid and wallet settlement completed' });
    } catch (error: any) {
      if (uploadedPath) {
        try { await supabase.storage.from('withdrawal-settlement-proofs').remove([uploadedPath]); } catch { /* best-effort cleanup */ }
      }
      const statusCode = error.message === 'Payment not found' ? 404 : 400;
      return res.status(statusCode).json({ success: false, message: error.message });
    }
  }

  /** Remove/revert a COMPLETED deposit: cuts the points back out of the
   *  user's wallet and marks the payment rejected. */
  async revertPayment(req: Request, res: Response) {
    try {
      const reason = req.body.adminNotes ?? req.body.adminNote ?? 'Deposit removed';
      const payment = await this.paymentsService.revertPayment(req.params.id, req.admin!.id, reason);
      res.json({ success: true, data: payment, message: 'Deposit reverted — points cut from wallet' });
    } catch (error: any) {
      const statusCode = error.message === 'Payment not found' ? 404 : 400;
      res.status(statusCode).json({ success: false, message: error.message });
    }
  }

  async getStats(req: Request, res: Response) {
    try {
      const stats = await this.paymentsService.getStats();
      res.json({ success: true, data: stats });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getPaymentById(req: Request, res: Response) {
    try {
      const payment = await this.paymentsService.getPaymentById(req.params.id);
      if (!payment) {
        return res.status(404).json({ success: false, message: 'Payment not found' });
      }
      res.json({ success: true, data: payment });
    } catch (error: any) {
      const statusCode = error.message === 'Payment not found' ? 404 : 500;
      res.status(statusCode).json({ success: false, message: error.message });
    }
  }
}
