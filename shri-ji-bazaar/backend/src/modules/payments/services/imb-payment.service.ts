export interface ImbCreateOrderResponse {
  orderId: string;
  paymentUrl: string;
  paytmLink?: string;
  bhimLink?: string;
  checkLink?: string;
  status: string;
}

export interface ImbWebhookPayload {
  orderId: string;
  paymentId?: string;
  status: 'success' | 'failed' | 'pending';
  amount: number;
  transactionId?: string;
  timestamp: string;
}

export interface ImbOrderStatus {
  orderId: string;
  status: 'success' | 'failed' | 'pending';
  amount: number;
  transactionId?: string;
}

export class ImbPaymentService {
  private readonly baseUrl: string;
  private readonly userToken: string;
  private readonly redirectUrl: string;

  constructor() {
    this.baseUrl = process.env.IMB_BASE_URL || 'https://api.imbpay.in';
    this.userToken = process.env.IMB_USER_TOKEN || '';
    this.redirectUrl = process.env.IMB_REDIRECT_URL || `${process.env.BASE_URL || 'http://localhost:3000'}/api/v1/payments/imb/callback`;
  }

  async createOrder(params: {
    amount: number;
    userId: string;
    userName: string;
    userMobile: string;
    userEmail?: string;
    description?: string;
  }): Promise<ImbCreateOrderResponse> {
    if (!this.userToken) {
      throw new Error('IMB payment gateway is not configured');
    }

    const orderId = this.generateOrderId(params.userId);

    try {
      console.log(`IMB create order: ${this.baseUrl}/v2/create-order, amount=${params.amount.toFixed(2)}, order=${orderId}`);

      // Try url-encoded first (many Indian payment gateways prefer this over multipart)
      const urlEncodedBody = new URLSearchParams();
      urlEncodedBody.set('customer_mobile', params.userMobile);
      urlEncodedBody.set('user_token', this.userToken);
      urlEncodedBody.set('amount', params.amount.toFixed(2));
      urlEncodedBody.set('order_id', orderId);
      urlEncodedBody.set('redirect_url', this.redirectUrl);
      urlEncodedBody.set('remark1', params.userEmail || params.userMobile);
      urlEncodedBody.set('remark2', params.userName);

      const response = await fetch(`${this.baseUrl}/v2/create-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json',
        },
        body: urlEncodedBody.toString(),
      });

      const responseText = await response.text();
      console.log('IMB create order response status:', response.status);

      let data: any = {};
      try {
        data = JSON.parse(responseText);
      } catch (e) {
        console.error('IMB create order: response is not JSON');
        throw new Error('Invalid response from IMB payment gateway: non-JSON response');
      }

      if (!response.ok || !data.result?.payment_url || !data.result?.orderId) {
        throw new Error(data.message || 'Invalid response from IMB payment gateway');
      }

      return {
        orderId: data.result.orderId,
        paymentUrl: data.result.payment_url,
        paytmLink: data.result.paytm_link,
        bhimLink: data.result.bhim_link,
        checkLink: data.result.check_link,
        status: data.result.status || 'created',
      };
    } catch (error: any) {
      console.error('IMB create order error:', error);
      throw new Error(error.message || 'Failed to create payment order');
    }
  }

  parseWebhookPayload(body: any): ImbWebhookPayload {
    // IMB sends form-urlencoded; body may already be parsed by express, or result may be a JSON string
    const raw: Record<string, any> = body && typeof body === 'object' && !Array.isArray(body) ? body : {};

    // Parse the 'result' field if it's a JSON string (IMB sends it this way for form-urlencoded webhooks)
    let result: Record<string, any> = {};
    if (raw.result) {
      if (typeof raw.result === 'string') {
        try {
          const parsed = JSON.parse(raw.result);
          result = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
        } catch {
          result = {};
        }
      } else if (typeof raw.result === 'object' && !Array.isArray(raw.result)) {
        result = raw.result;
      }
    }

    // IMB uses uppercase status: SUCCESS / FAILED / PENDING
    const rawStatus = String(raw.status || raw.txnStatus || '').trim().toUpperCase();
    const txnStatus = String(result.txnStatus || result.status || '').trim().toUpperCase();
    let status: 'success' | 'failed' | 'pending' = 'pending';
    if (
      rawStatus === 'COMPLETED' || rawStatus === 'SUCCESS' ||
      txnStatus === 'COMPLETED' || txnStatus === 'SUCCESS'
    ) {
      status = 'success';
    } else if (['FAILED', 'FAIL', 'CANCELLED', 'REJECTED'].includes(rawStatus) ||
      ['FAILED', 'FAIL', 'CANCELLED', 'REJECTED'].includes(txnStatus)) {
      status = 'failed';
    }

    // Amount may be integer (rupees) or string
    const rawAmount = result.amount ?? raw.amount;
    const amount = typeof rawAmount === 'number' ? rawAmount : parseFloat(rawAmount || '0');

    return {
      orderId: String(raw.order_id || raw.orderId || result.orderId || ''),
      paymentId: raw.payment_id || raw.paymentId || result.payment_id || result.paymentId || result.txnId,
      status,
      amount: isNaN(amount) ? 0 : amount,
      transactionId: raw.transaction_id || raw.transactionId || result.utr || result.transaction_id || result.txnId,
      timestamp: raw.date || raw.timestamp || result.date || new Date().toISOString(),
    };
  }

  /** Verify callback data against IMB's authenticated order-status endpoint. */
  async checkOrderStatus(orderId: string): Promise<ImbOrderStatus> {
    if (!this.userToken) throw new Error('IMB payment gateway is not configured');

    const body = new URLSearchParams({ user_token: this.userToken, order_id: orderId });
    const response = await fetch(`${this.baseUrl}/v2/check-order-status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: body.toString(),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`IMB status check failed (${response.status})`);

    const raw: any = await response.json();
    if (raw?.status === 'ERROR' || raw?.success === false) {
      throw new Error(String(raw?.message || 'IMB could not verify this payment'));
    }
    const result = raw.result && typeof raw.result === 'object' ? raw.result : {};
    const statusText = String(result.txnStatus || result.status || raw.status || '').trim().toUpperCase();
    const status: ImbOrderStatus['status'] =
      statusText === 'COMPLETED' || statusText === 'SUCCESS'
        ? 'success'
        : statusText === 'FAILED' || statusText === 'FAIL' || statusText === 'CANCELLED'
          ? 'failed'
          : 'pending';
    const rawAmount = result.amount ?? raw.amount;
    const amount = typeof rawAmount === 'number' ? rawAmount : Number.parseFloat(String(rawAmount ?? '0'));

    return {
      orderId: String(result.orderId || result.order_id || raw.order_id || raw.orderId || ''),
      status,
      amount: Number.isFinite(amount) ? amount : 0,
      transactionId: String(result.utr || result.txnId || raw.transaction_id || '') || undefined,
    };
  }

  private generateOrderId(userId: string): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    return `IMB_${userId.substring(0, 8)}_${timestamp}_${random}`.toUpperCase();
  }

  isConfigured(): boolean {
    return !!this.userToken;
  }
}
