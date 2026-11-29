/**
 * Shri Ji Bazaar - Banners Repository (Supabase)
 */

import { supabase } from '../../../config/database.config';
import { randomUUID } from 'crypto';

export class BannerRepository {
  async findAll(options?: any): Promise<{ data: any[]; meta: any }> {
    let query = supabase.from('banners').select('*');
    if (options?.status) query = query.eq('status', options.status);
    const { data, error } = await query.order('sort_order', { ascending: true }).order('created_at', { ascending: false });
    if (error) throw new Error(`Failed to load banners: ${error.message}`);
    const now = Date.now();
    const visible = (data || []).filter((banner: any) => {
      if (options?.status !== 'active') return true;
      const startsAt = banner.start_date ? new Date(banner.start_date).getTime() : null;
      const endsAt = banner.end_date ? new Date(banner.end_date).getTime() : null;
      return (startsAt === null || startsAt <= now) && (endsAt === null || endsAt >= now);
    });
    return { data: visible, meta: { total: visible.length } };
  }

  async uploadImage(file: Express.Multer.File): Promise<string> {
    const extensionByMime: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/gif': 'gif',
    };
    const filePath = `${randomUUID()}.${extensionByMime[file.mimetype]}`;
    const { error } = await supabase.storage.from('banners').upload(filePath, file.buffer, {
      contentType: file.mimetype,
      cacheControl: '3600',
      upsert: false,
    });
    if (error) throw new Error(`Banner image upload failed: ${error.message}`);
    return supabase.storage.from('banners').getPublicUrl(filePath).data.publicUrl;
  }

  async findById(id: string): Promise<any | null> {
    const { data } = await supabase.from('banners').select('*').eq('id', id).single();
    return data || null;
  }

  async create(data: any): Promise<any> {
    const { data: record, error } = await supabase.from('banners').insert({
      title: data.title,
      image: data.image,
      description: data.description || '',
      action: data.action || '',
      action_value: data.actionValue || '',
      status: data.status || 'active',
      sort_order: data.sortOrder || 0,
      start_date: data.startDate || null,
      end_date: data.endDate || null,
    }).select().single();
    if (error) throw new Error(`Failed to create banner: ${error.message}`);
    return record;
  }

  async update(id: string, data: any): Promise<any> {
    const updateData: any = {};
    if (data.title !== undefined) updateData.title = data.title;
    if (data.image !== undefined) updateData.image = data.image;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.action !== undefined) updateData.action = data.action;
    if (data.actionValue !== undefined) updateData.action_value = data.actionValue;
    if (data.status) updateData.status = data.status;
    if (data.sortOrder !== undefined) updateData.sort_order = data.sortOrder;
    updateData.updated_at = new Date().toISOString();

    const { data: record, error } = await supabase.from('banners').update(updateData).eq('id', id).select().single();
    if (error) throw new Error(`Failed to update banner: ${error.message}`);
    return record;
  }

  async delete(id: string): Promise<void> {
    const { error } = await supabase.from('banners').update({ status: 'inactive', updated_at: new Date().toISOString() }).eq('id', id);
    if (error) throw new Error(`Failed to deactivate banner: ${error.message}`);
  }
}
