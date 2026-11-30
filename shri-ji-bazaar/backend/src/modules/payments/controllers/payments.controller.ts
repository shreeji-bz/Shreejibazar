import { Request, Response } from 'express';
import { PaymentsService } from '../services/payments.service';
import { ImbPaymentService } from '../services/imb-payment.service';
import { upload } from '../../../common/middleware/upload.middleware';
import path from 'path';
import fs from 'fs';

export class PaymentsController {
  constructor(private paymentsService: PaymentsService, private router: any) {
    this.initializeRoutes();
  }

  initializeRoutes() {
    this.router.post('/deposit', this.createDeposit.bind(this));
    this.router.post('/withdraw', this.createWithdrawal.bind(this));
    this.router.post('/withdrawal', upload.single('qr_image'), this.createWithdrawal.bind(this));
    this.router.get('/', this.getHistory.bind(this));
    this.router.get('/history', this.getHistory.bind(this));
    this.router.get('/pending/deposits', this.getPendingDeposits.bind(this));
    this.router.get('/pending/withdrawals', this.getPendingWithdrawals.bind(this));
    this.router.get('/withdrawal-config', async (_req: Request, res: Response) => {
      try { res.json({ success: true, data: await this.paymentsService.getWithdrawalConfig() }); }
      catch { res.status(503).json({ success: false, message: 'Withdrawal settings unavailable' }); }
    });
    this.router.get('/:id', this.getById.bind(this));
    this.router.post('/imb/:id/verify', async (req: Request, res: Response) => {
      try {
        const status = await this.paymentsService.reconcileGatewayDeposit(req.user!.id, req.params.id);
        res.json({success: true, data: {status}});
      } catch (error) { res.status(400).json({success: false, message: (error as Error).message}); }
    });
    this.router.post('/imb/create-order', this.createImbOrder.bind(this));
  }

  async createDeposit(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }
      const { amount, method, referenceId, notes, utrNumber, screenshotUrl } = req.body;
      const methodMap: Record<string, string> = {
        'upi': 'upi',
        'bank transfer': 'bank_transfer',
        'paytm': 'paytm',
        'phonepe': 'phonepe',
        'cash': 'cash',
        'points': 'points',
        'admin': 'admin',
        'imps (imb)': 'imps',
        'imps': 'imps',
      };
      const methodKey = typeof method === 'string' ? method.toLowerCase().trim() : method;
      const normalizedMethod = methodMap[methodKey] || methodKey;
      const data = await this.paymentsService.createDeposit(
        userId,
        amount,
        normalizedMethod,
        referenceId,
        notes,
        { utrNumber, screenshotUrl },
      );
      res.status(201).json({ success: true, data });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async createWithdrawal(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }
      const { amount, method, referenceId, notes, bankDetails, upiId } = req.body;
      const methodMap: Record<string, string> = {
        'upi': 'upi',
        'bank transfer': 'bank_transfer',
        'qr': 'qr',
        'paytm': 'paytm',
        'phonepe': 'phonepe',
        'cash': 'cash',
        'points': 'points',
        'admin': 'admin',
        'imps (imb)': 'imps',
        'imps': 'imps',
      };
      const methodKey = typeof method === 'string' ? method.toLowerCase().trim() : method;
      const normalizedMethod = methodMap[methodKey] || methodKey;

      // Handle QR image upload
      let qrImageUrl: string | undefined;
      const uploadedFile = (req as any).file;
      if (uploadedFile && uploadedFile.filename) {
        // Move file to a dedicated withdrawals subdirectory
        const withdrawalsDir = path.join(process.cwd(), 'uploads', 'withdrawals');
        if (!fs.existsSync(withdrawalsDir)) {
          fs.mkdirSync(withdrawalsDir, { recursive: true });
        }
        const ext = path.extname(uploadedFile.filename);
        const newFilename = `${Date.now()}-${uploadedFile.filename}`;
        const destination = path.join(withdrawalsDir, newFilename);
        fs.renameSync(uploadedFile.path, destination);
        qrImageUrl = `/uploads/withdrawals/${newFilename}`;
      }

      const data = await this.paymentsService.createWithdrawal(
        userId,
        amount,
        normalizedMethod,
        referenceId,
        notes,
        bankDetails,
        upiId,
        qrImageUrl,
      );
      res.status(201).json({ success: true, data });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async getHistory(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }
      const page = Math.max(1, parseInt(req.query.page as string) || 1);
      const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
      const type = req.query.type as string | undefined;
      const status = req.query.status as string | undefined;
      const result = await this.paymentsService.getPaymentHistory(userId, page, limit, type, status);
      res.json({
        success: true,
        data: result.data,
        meta: { total: result.total, page, limit, totalPages: Math.ceil(result.total / limit) },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getPendingDeposits(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }
      const limit = Math.min(100, parseInt(req.query.limit as string) || 50);
      const result = await this.paymentsService.getPaymentHistory(userId, 1, limit, 'deposit', 'pending');
      res.json({ success: true, data: result.data, count: result.data.length });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getPendingWithdrawals(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }
      const limit = Math.min(100, parseInt(req.query.limit as string) || 50);
      const result = await this.paymentsService.getPaymentHistory(userId, 1, limit, 'withdrawal', 'pending');
      res.json({ success: true, data: result.data, count: result.data.length });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getById(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }
      const payment = await this.paymentsService.getPaymentHistory(userId, 1, 100);
      const found = payment.data.find((p) => p.id === req.params.id);
      if (!found) {
        res.status(404).json({ success: false, message: 'Payment not found' });
        return;
      }
      res.json({ success: true, data: found });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  // IMB Payment Gateway: Create IMPS payment order
  async createImbOrder(req: Request, res: Response) {
    try {
      const { amount, description } = req.body;
      const user = (req as any).user; // Set by authenticateToken middleware

      if (!user) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }

      if (!Number.isSafeInteger(amount) || amount < 20) {
        res.status(400).json({ success: false, message: 'Valid amount is required' });
        return;
      }

      const imbService = new ImbPaymentService();
      const result = await imbService.createOrder({
        amount,
        userId: user.id,
        userName: user.name || 'User',
        userMobile: user.mobile || '',
        userEmail: user.email || undefined,
        description: description || `Deposit via IMPS`,
      });

      // Create a pending deposit record in our system
      const deposit = await this.paymentsService.createPendingGatewayDeposit(
        user.id,
        amount,
        'imps',
        result.orderId,
        `IMPS payment via IMB gateway - Order: ${result.orderId}`
      );

      res.status(201).json({
        success: true,
        data: {
          orderId: result.orderId,
          paymentUrl: result.paymentUrl,
          amount,
          depositId: deposit.id,
        },
      });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  // IMB Payment Gateway: Browser callback (redirect after payment)
  async imbCallback(req: Request, res: Response) {
    res.type('html').send('<meta name="viewport" content="width=device-width,initial-scale=1"><h2>Checking payment</h2><p>Your wallet updates after gateway confirmation. You can check the deposit in payment history.</p>');
  }

  // IMB Payment Gateway: Webhook for server-to-server payment notifications
  async imbWebhook(req: Request, res: Response) {
    try {
      const imbService = new ImbPaymentService();

      // IMB sends form-urlencoded data; express json parser won't parse it
      // Use req.body directly (express.urlencoded() should be configured in app.ts)
      console.log('IMB webhook received:', JSON.stringify(req.body));

      const payload = imbService.parseWebhookPayload(req.body);
      console.log(`IMB webhook: order=${payload.orderId}, status=${payload.status}, amount=${payload.amount}, txnId=${payload.transactionId}`);

      if (!payload.orderId) {
        res.status(400).json({ success: false, message: 'Missing gateway order ID' });
        return;
      }

      // Match the immutable gateway order reference, never a substring in notes.
      const { supabase } = require('../../../config/database.config');
      const { data: payment } = await supabase
        .from('payments')
        .select('*')
        .eq('reference_id', payload.orderId)
        .eq('type', 'deposit')
        .maybeSingle();

      if (!payment) {
        console.log(`IMB webhook: no deposit found for order ${payload.orderId}`);
        res.status(404).json({ success: false, message: 'Gateway order not found' });
        return;
      }

      if (payment.provider !== 'imb' || payment.method !== 'imps') {
        res.status(400).json({ success: false, message: 'Order is not an IMB gateway deposit' });
        return;
      }

      // Webhook payloads are notifications, not proof of payment. Confirm the
      // order with IMB over an authenticated server-to-server request first.
      const verified = await imbService.checkOrderStatus(payload.orderId);
      if (verified.orderId !== payload.orderId) {
        res.status(400).json({ success: false, message: 'Gateway order verification mismatch' });
        return;
      }

      if (verified.status === 'pending') {
        res.status(200).json({ success: true, message: 'Payment is still pending' });
        return;
      }
      if (verified.status === 'failed') {
        if (payment.status === 'pending') {
          await this.paymentsService.rejectPayment(payment.id, 'imb_gateway', 'IMPS payment failed');
        }
        res.status(200).json({ success: true, message: 'Payment failed' });
        return;
      }

      if (Number(verified.amount) !== Number(payment.amount)) {
        console.error(`IMB amount mismatch for payment ${payment.id}: order=${payment.amount}, callback=${payload.amount}, verified=${verified.amount}`);
        res.status(400).json({ success: false, message: 'Gateway payment amount mismatch' });
        return;
      }

      if (payment.status === 'pending') {
        const transactionId = verified.transactionId || payload.transactionId;
        await this.paymentsService.approveDeposit(
          payment.id,
          'imb_gateway',
          `IMPS payment confirmed - Txn: ${transactionId || 'verified'}`,
          { txnId: transactionId },
        );
      }
      // Repeated webhooks for an already-completed order are acknowledged;
      // the atomic approval RPC ensures the wallet can only be credited once.
      console.log(`IMB deposit verified: paymentId=${payment.id}, userId=${payment.user_id}, amount=${payment.amount}`);

      res.status(200).json({ success: true });
    } catch (error: any) {
      console.error('IMB webhook error:', error);
      res.status(500).json({ success: false, message: 'Webhook processing failed' });
    }
  }
}
