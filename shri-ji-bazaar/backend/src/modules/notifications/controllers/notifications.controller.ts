import { Request, Response } from 'express';
import { supabase } from '../../../config/database.config';
import { notificationDelivery } from '../services/notification-delivery.service';
import { bannerImageUpload } from '../../banners/banner-upload.middleware';
import { randomUUID } from 'crypto';

export class NotificationsController {
  private isAdmin: boolean;
  constructor(private router: any, isAdmin = false) {
    this.isAdmin = isAdmin;
    this.initializeRoutes();
  }

  initializeRoutes() {
    if (this.isAdmin) {
      this.router.get('/', this.listAllNotifications.bind(this));
      this.router.get('/history', async (req: Request, res: Response) => {
        const start = (Math.max(1, Number.parseInt(String(req.query.page)) || 1) - 1) * 20;
        const { data, count, error } = await supabase.from('push_history')
          .select('id,title,message,type,image,audience,total,sent,failed,skipped,state,created_at,parent_id', { count: 'exact' })
          .neq('state', 'deleted')
          .order('created_at', { ascending: false }).order('id').range(start, start + 19);
        if (error) return res.status(500).json({ success: false, message: error.message });
        res.json({ success: true, data, total: count });
      });
      this.router.delete('/history/:id', async (req: Request, res: Response) => {
        const { data, error } = await supabase.from('push_history')
          .update({ state: 'deleted' }).eq('id', req.params.id)
          .neq('state', 'sending').neq('state', 'deleted').select('id').maybeSingle();
        if (error) return res.status(500).json({ success: false, message: error.message });
        if (!data) return res.status(409).json({ success: false, message: 'Send is unavailable or still in progress.' });
        res.json({ success: true });
      });
      this.router.post('/history/:id/resend', async (req: Request, res: Response) => {
        const mode = req.body?.mode;
        if (mode !== 'failed' && mode !== 'all') return res.status(400).json({ message: 'Invalid audience' });
        try {
          const { data, error } = await supabase.from('push_history')
            .select('id').eq('id', req.params.id).neq('state', 'deleted').maybeSingle();
          if (error) throw error;
          if (!data) return res.status(404).json({ success: false, message: 'Send not found.' });
          const result = await notificationDelivery.resend(req.params.id, mode);
          res.json({ success: true, ...result });
        } catch (err: any) {
          res.status(400).json({ success: false, message: err.message });
        }
      });
      this.router.get('/schedules', this.listSchedules.bind(this));
      this.router.post('/schedules', this.createSchedule.bind(this));
      this.router.patch('/schedules/:id', this.updateSchedule.bind(this));
      this.router.delete('/schedules/:id', this.deleteSchedule.bind(this));
      this.router.get('/push-status', this.getPushStatus.bind(this));
      this.router.post('/upload-image', bannerImageUpload.single('image'), this.uploadImage.bind(this));
      this.router.post('/send', this.sendNotification.bind(this));
      this.router.patch('/mark-all-read', this.markAllRead.bind(this));
      this.router.delete('/:id', this.deleteNotification.bind(this));
    } else {
      this.router.get('/', this.getUserNotifications.bind(this));
      this.router.get('/unread-count', this.getUnreadCount.bind(this));
      this.router.patch('/:id/read', this.markAsRead.bind(this));
      this.router.patch('/mark-all-read', this.markAllAsRead.bind(this));
      this.router.patch('/read-all', this.markAllAsRead.bind(this));
      this.router.post('/devices', this.registerDevice.bind(this));
      this.router.delete('/devices', this.unregisterDevice.bind(this));
    }
  }

  async listAllNotifications(req: Request, res: Response) {
    try {
      const page = Math.max(1, parseInt(req.query.page as string) || 1);
      const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
      const from = (page - 1) * limit;
      const to = from + limit - 1;

      const { data, count } = await supabase
        .from('notifications')
        .select('*, users(name, mobile)', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);

      const rows = (data || []).map((row: any) => ({
        ...row,
        user_name: row.users?.name,
        user_mobile: row.users?.mobile,
      }));

      res.json({
        success: true,
        data: rows,
        meta: { total: count || 0, page, limit, totalPages: Math.ceil((count || 0) / limit) },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async deleteNotification(req: Request, res: Response) {
    try {
      await supabase.from('notifications').delete().eq('id', req.params.id);
      res.json({ success: true, message: 'Notification deleted' });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async markAllRead(req: Request, res: Response) {
    try {
      await supabase.from('notifications').update({ is_read: true }).eq('is_read', false);
      res.json({ success: true, message: 'All marked as read' });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getUserNotifications(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ success: false, message: 'Unauthorized' });
      }
      const page = Math.max(1, parseInt(req.query.page as string) || 1);
      const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
      const from = (page - 1) * limit;
      const to = from + limit - 1;

      const { data, count } = await supabase
        .from('notifications')
        .select('*', { count: 'exact' })
        .or(`user_id.eq.${userId},user_id.is.null`)
        .order('created_at', { ascending: false })
        .range(from, to);

      res.json({
        success: true,
        data: data || [],
        meta: { total: count || 0, page, limit, totalPages: Math.ceil((count || 0) / limit) },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async getUnreadCount(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ success: false, message: 'Unauthorized' });
      }

      const { count } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .or(`user_id.eq.${userId},user_id.is.null`)
        .eq('is_read', false);

      res.json({ success: true, count: count || 0 });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async markAsRead(req: Request, res: Response) {
    try {
      await supabase.from('notifications').update({ is_read: true }).eq('id', req.params.id);
      res.json({ success: true, message: 'Marked as read' });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async markAllAsRead(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ success: false, message: 'Unauthorized' });
      }

      await supabase
        .from('notifications')
        .update({ is_read: true })
        .or(`user_id.eq.${userId},user_id.is.null`)
        .eq('is_read', false);

      res.json({ success: true, message: 'All marked as read' });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async listSchedules(_req: Request, res: Response) {
    const { data, error } = await supabase.from('scheduled_push_notifications').select('*').order('created_at', { ascending: false });
    if (error) return res.status(500).json({ success: false, message: error.message });
    res.json({ success: true, data: data || [] });
  }

  async createSchedule(req: Request, res: Response) {
    const { title, message, type, image, frequency, weekday, sendTime, startDate, endDate, target, userIds } = req.body;
    if (!title?.trim() || !message?.trim() || !/^([01]\d|2[0-3]):[0-5]\d$/.test(sendTime || '')) {
      return res.status(400).json({ success: false, message: 'Enter a title, message, and valid send time.' });
    }
    if (!['daily', 'weekly'].includes(frequency) || (frequency === 'weekly' && (!Number.isInteger(weekday) || weekday < 1 || weekday > 7))) {
      return res.status(400).json({ success: false, message: 'Choose a valid daily or weekly schedule.' });
    }
    const users = target === 'users' ? [...new Set(Array.isArray(userIds) ? userIds : [])] : null;
    if (target === 'users' && !users?.length) return res.status(400).json({ success: false, message: 'Select user IDs.' });
    const start = startDate || new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    if (endDate && endDate < start) return res.status(400).json({ success: false, message: 'End date must be after start date.' });
    const { data, error } = await supabase.from('scheduled_push_notifications').insert({
      title: title.trim(), message: message.trim(), type: type || 'info', image: image || null,
      frequency, weekday: frequency === 'weekly' ? weekday : null, send_time: sendTime,
      start_date: start, end_date: endDate || null, target: target || 'all', user_ids: users,
      created_by: req.admin?.id, next_run_at: new Date(start + 'T' + sendTime + ':00+05:30').toISOString(),
    }).select().single();
    if (error) return res.status(400).json({ success: false, message: error.message });
    res.status(201).json({ success: true, data });
  }

  async updateSchedule(req: Request, res: Response) {
    const update = Object.fromEntries(Object.entries(req.body).filter(([key]) => ['status', 'end_date'].includes(key)));
    if (update.status && !['active', 'paused'].includes(String(update.status))) {
      return res.status(400).json({ success: false, message: 'Invalid schedule status.' });
    }
    const { data, error } = await supabase.from('scheduled_push_notifications')
      .update({ ...update, updated_at: new Date().toISOString() }).eq('id', req.params.id).select().single();
    if (error) return res.status(400).json({ success: false, message: error.message });
    res.json({ success: true, data });
  }

  async deleteSchedule(req: Request, res: Response) {
    const { error } = await supabase.from('scheduled_push_notifications').delete().eq('id', req.params.id);
    if (error) return res.status(400).json({ success: false, message: error.message });
    res.json({ success: true });
  }

  async sendNotification(req: Request, res: Response) {
    try {
      const { title, message, type, target, userIds, image } = req.body;
      if (typeof title !== 'string' || typeof message !== 'string') {
        return res.status(400).json({ success: false, message: 'Title and message are required' });
      }
      const selected = target === 'all' ? null : [...new Set(Array.isArray(userIds) ? userIds : [])];
      if (selected && selected.length === 0) {
        return res.status(400).json({ success: false, message: 'Select at least one user' });
      }
      const result = await notificationDelivery.sendToUsers({ title, message, type, image }, selected);

      const { io } = require('../../../config/websocket.config');
      if (io) {
        io.emit('notification:new', { title, message, type, image });
      }

      res.json({ success: true, message: 'Notification sent', ...result });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async uploadImage(req: Request, res: Response) {
    try {
      if (!req.file) return res.status(400).json({ success: false, message: 'Choose an image to upload' });
      const extensionByMime: Record<string, string> = {
        'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
      };
      const filePath = `notifications/${randomUUID()}.${extensionByMime[req.file.mimetype]}`;
      const { error } = await supabase.storage.from('banners').upload(filePath, req.file.buffer, {
        contentType: req.file.mimetype, cacheControl: '3600', upsert: false,
      });
      if (error) throw new Error(error.message);
      const imageUrl = supabase.storage.from('banners').getPublicUrl(filePath).data.publicUrl;
      res.status(201).json({ success: true, data: { imageUrl } });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message || 'Notification image upload failed' });
    }
  }

  async getPushStatus(_req: Request, res: Response) {
    try {
      const status = await notificationDelivery.getPushStatus();
      res.json({ success: true, data: status });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  async registerDevice(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
      await notificationDelivery.registerDevice(userId, req.body.token);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }

  async unregisterDevice(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
      await notificationDelivery.unregisterDevice(userId, req.body?.token);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message });
    }
  }
}
