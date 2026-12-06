import { get, post, patch, uploadFile, del } from './api';

export async function fetchNotifications() { return get('/v1/admin/notifications'); }
export async function fetchPushStatus() { return get('/v1/admin/notifications/push-status'); }
export async function sendNotification(data: any) { return post('/v1/admin/notifications/send', data); }
export async function uploadNotificationImage(file: File) { return uploadFile('/v1/admin/notifications/upload-image', file, 'image'); }
export async function markAllRead() { return patch('/v1/admin/notifications/mark-all-read', {}); }

export async function fetchPushSchedules() { return get('/v1/admin/notifications/schedules'); }
export async function createPushSchedule(data: any) { return post('/v1/admin/notifications/schedules', data); }
export async function updatePushSchedule(id: string, data: any) { return patch(`/v1/admin/notifications/schedules/${id}`, data); }
export async function deletePushSchedule(id: string) { return del(`/v1/admin/notifications/schedules/${id}`); }
