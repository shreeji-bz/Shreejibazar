import { Request, Response, NextFunction } from 'express';
import { supabase } from '../../config/database.config';

function redact(value: any, depth = 0): any {
  if (depth > 5) return '[truncated]';
  if (Array.isArray(value)) return value.slice(0, 100).map(item => redact(item, depth + 1));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [
      key, /password|token|secret|authorization|cookie|private.?key|otp|reset.?code/i.test(key)
        ? '[redacted]' : redact(item, depth + 1),
    ]));
  }
  return typeof value === 'string' ? value.slice(0, 2000) : value;
}

export function auditAdminRequest(req: Request, res: Response, next: NextFunction) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  const path = req.originalUrl.split('?')[0];
  res.once('finish', () => {
    const segments = path.split('/admin/')[1]?.split('/') || [];
    const entityId = segments.find(segment => /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(segment));
    void supabase.from('audit_logs').insert({
      admin_id: req.admin?.id || null,
      action: req.method + ' ' + path,
      entity: segments[0] || 'admin',
      entity_id: entityId || null,
      ip_address: req.ip,
      user_agent: req.get('user-agent') || '',
      metadata: {
        source: 'admin_request', actorName: req.admin?.name,
        statusCode: res.statusCode, outcome: res.statusCode < 400 ? 'success' : 'failed',
        request: /password|token|secret|credential|private.?key/i.test(path) ? '[redacted]' : redact(req.body), file: req.file ? { name: req.file.originalname, size: req.file.size } : undefined,
      },
    }).then(({ error }) => {
      if (error) console.error('Audit write failed', error.code);
    }, () => console.error('Audit write failed'));
  });
  next();
}
