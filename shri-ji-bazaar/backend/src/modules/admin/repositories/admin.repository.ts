/**
 * Shri Ji Bazaar - Admin Repository (Supabase)
 */

import { supabase } from '../../../config/database.config';

export class AdminRepository {
  async findByEmail(email: string): Promise<any | null> {
    const { data } = await supabase.from('admins').select('*').eq('email', email).single();
    return data || null;
  }

  async findById(id: string): Promise<any | null> {
    const { data } = await supabase.from('admins').select('*').eq('id', id).single();
    return data || null;
  }

  async updateLastLogin(id: string): Promise<void> {
    await supabase.from('admins').update({ last_login: new Date().toISOString() }).eq('id', id);
  }

  async logAudit(data: any): Promise<void> {
    await supabase.from('audit_logs').insert({
      admin_id: data.adminId,
      action: data.action,
      entity: data.entity,
      entity_id: data.entityId,
      metadata: data.metadata || {},
      ip_address: data.ipAddress,
      user_agent: data.userAgent || '',
    });
  }

  async getAuditLogs(options: any = {}): Promise<any[]> {
    let query = supabase.from('audit_logs').select('*, admins(name, email)');
    if (options.adminId) query = query.eq('admin_id', options.adminId);
    if (options.entity) query = query.eq('entity', options.entity);
    if (options.action) query = query.eq('action', options.action);
    const limit = Math.min(100, Math.max(1, Number(options.limit) || 50));
    const offset = Math.max(0, Number(options.offset) || 0);
    if (options.from) query = query.gte('created_at', new Date(options.from).toISOString());
    if (options.to) query = query.lte('created_at', new Date(options.to).toISOString());
    const { data, error } = await query.order('created_at', { ascending: false }).order('id').range(offset, offset + limit - 1);
    if (error) throw new Error(error.message);
    return (data || []).map(row => ({
      ...row, adminName: row.admins?.name || row.metadata?.actorName || 'System / unavailable',
      adminEmail: row.admins?.email, createdAt: row.created_at,
    }));
  }
}
