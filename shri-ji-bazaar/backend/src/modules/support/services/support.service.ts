import { SupportRepository } from '../repositories/support.repository';

export class SupportService {
  constructor(private supportRepo: SupportRepository) {}

  async getAll(options?: any) {
    return this.supportRepo.getTickets(options?.userId);
  }

  async getById(id: string, userId?: string, isAdmin = false) {
    const ticket = await this.supportRepo.getTicket(id, userId, isAdmin);
    if (!ticket) throw new Error('Ticket not found');
    return ticket;
  }

  async create(data: { userId: string; subject: string; category: string; description: string }) {
    return this.supportRepo.create(data);
  }

  async update(id: string, data: any, adminId?: string) {
    if (!['open', 'in_progress', 'waiting', 'resolved', 'closed'].includes(data.status)) throw new Error('Invalid ticket status');
    return this.supportRepo.updateStatus(id, data.status, adminId);
  }

  async addMessage(data: { ticketId: string; userId: string; message: string; attachment?: string }) {
    return this.supportRepo.addMessage(data);
  }

  async addAdminMessage(ticketId: string, message: string, adminId?: string) {
    return this.supportRepo.addAdminMessage({ ticketId, senderId: adminId, message });
  }
}
