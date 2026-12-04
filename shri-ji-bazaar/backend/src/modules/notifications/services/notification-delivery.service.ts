import { getApps, initializeApp, cert, App } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { readFileSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { supabase } from '../../../config/database.config';

export interface NotificationPayload {
  title: string;
  message: string;
  type?: string;
  image?: string;
}

/** Persists notifications for the in-app inbox and sends FCM when configured. */
export class NotificationDeliveryService {
  private firebaseApp: App | null = null;

  async sendToUsers(payload: NotificationPayload, userIds: string[] | null) {
    if (!payload.title?.trim() || !payload.message?.trim()) {
      throw new Error('Title and message are required');
    }

    const { data: inserted, error } = await supabase.rpc('send_inbox_notification', {
      p_title: payload.title.trim(),
      p_message: payload.message.trim(),
      p_type: this.inboxType(payload.type),
      p_users: userIds,
      p_image: payload.image || null,
    });
    if (error) throw new Error(error.message);

    const usersQuery = supabase.from('notification_devices').select('token');
    const { data: devices, error: devicesError } = userIds?.length
      ? await usersQuery.in('user_id', userIds)
      : await usersQuery;
    if (devicesError) throw new Error(devicesError.message);

    const tokens = [...new Set((devices || []).map((device: any) => device.token).filter(Boolean))];
    let push: { sent: number; failed: number; configured: boolean; error?: string };
    try {
      push = await this.sendTokens(tokens, payload);
    } catch (error: any) {
      console.error('Firebase push delivery failed:', error.message);
      push = { sent: 0, failed: tokens.length, configured: this.isConfigured(), error: error.message };
    }
    return {
      inboxSent: Number(inserted || 0),
      pushSent: push.sent,
      pushFailed: push.failed,
      pushConfigured: push.configured,
      ...(push.error ? { pushError: push.error } : {}),
    };
  }

  async sendResult(roundId: string, gameName: string, result: string) {
    const { data: wagers, error } = await supabase
      .from('wagers')
      .select('user_id')
      .eq('round_id', roundId)
      .in('status', ['won', 'lost']);
    if (error) throw new Error(error.message);
    const users = [...new Set((wagers || []).map((wager: any) => wager.user_id).filter(Boolean))];
    if (!users.length) return { inboxSent: 0, pushSent: 0, pushFailed: 0, pushConfigured: this.isConfigured() };

    return this.sendToUsers({
      title: `${gameName} result declared`,
      message: `The result is ${result}. Check your plays and wallet for this market.`,
      type: 'result',
    }, users);
  }

  async registerDevice(userId: string, token: string) {
    if (!token?.trim()) throw new Error('Notification token is required');
    const { error } = await supabase.from('notification_devices').upsert(
      { token: token.trim(), user_id: userId },
      { onConflict: 'token' },
    );
    if (error) throw new Error(error.message);
  }

  async unregisterDevice(userId: string, token: string) {
    const { error } = await supabase.from('notification_devices').delete()
      .eq('token', token).eq('user_id', userId);
    if (error) throw new Error(error.message);
  }

  async getPushStatus() {
    const { count, error } = await supabase
      .from('notification_devices')
      .select('token', { count: 'exact', head: true });
    if (error) throw new Error(error.message);
    return {
      configured: this.isConfigured(),
      registeredDevices: count || 0,
    };
  }

  private inboxType(type?: string) {
    if (type === 'alert') return 'error';
    if (type === 'promotion') return 'info';
    return type && ['info', 'success', 'warning', 'error', 'result'].includes(type) ? type : 'info';
  }

  private isConfigured() {
    return Boolean(
      process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
      process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 ||
      process.env.FIREBASE_SERVICE_ACCOUNT_PATH,
    );
  }

  private firebase() {
    if (this.firebaseApp) return this.firebaseApp;
    const keyPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
      (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64
        ? Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64, 'base64').toString('utf8')
        : keyPath
          ? readFileSync(isAbsolute(keyPath) ? keyPath : resolve(process.cwd(), keyPath), 'utf8')
          : undefined);
    if (!raw) return null;
    const credentials = JSON.parse(raw);
    this.firebaseApp = getApps()[0] || initializeApp({ credential: cert(credentials) });
    return this.firebaseApp;
  }

  private async sendTokens(tokens: string[], payload: NotificationPayload) {
    const app = this.firebase();
    if (!app || tokens.length === 0) {
      return { sent: 0, failed: 0, configured: Boolean(app) };
    }
    let sent = 0;
    let failed = 0;
    for (let offset = 0; offset < tokens.length; offset += 500) {
      const batch = tokens.slice(offset, offset + 500);
      const response = await getMessaging(app).sendEachForMulticast({
        tokens: batch,
        notification: {
          title: payload.title,
          body: payload.message,
          ...(payload.image ? { imageUrl: payload.image } : {}),
        },
        data: { type: this.inboxType(payload.type), ...(payload.image ? { image: payload.image } : {}) },
        android: { priority: 'high', notification: { channelId: 'shri_ji_bazaar_alerts' } },
      });
      sent += response.successCount;
      failed += response.failureCount;
      const invalid = response.responses
        .map((result, index) => !result.success && ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'].includes(result.error?.code || '') ? batch[index] : null)
        .filter((token): token is string => Boolean(token));
      if (invalid.length) {
        await supabase.from('notification_devices').delete().in('token', invalid);
      }
    }
    return { sent, failed, configured: true };
  }
}

export const notificationDelivery = new NotificationDeliveryService();
