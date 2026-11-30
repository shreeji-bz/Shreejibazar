import { Request, Response } from 'express';
import { SupportService } from '../services/support.service';

export class SupportController {
  constructor(private supportService: SupportService, private router: any) {
    this.initializeRoutes();
  }
  initializeRoutes() {
    this.router.get('/', this.getAll.bind(this));
    this.router.get('/tickets', this.getAll.bind(this));
    this.router.get('/tickets/:id', this.getById.bind(this));
    this.router.get('/:id', this.getById.bind(this));
    this.router.post('/', this.create.bind(this));
    this.router.patch('/tickets/:id', this.update.bind(this));
    this.router.patch('/:id', this.update.bind(this));
    this.router.post('/tickets/:id/reply', this.reply.bind(this));
    this.router.post('/tickets/:id/messages', this.addMessage.bind(this));
    this.router.post('/:id/messages', this.addMessage.bind(this));
    this.router.post('/:id/reply', this.reply.bind(this));
  }
  async reply(req: Request, res: Response) {
    try {
      const data = await this.supportService.addAdminMessage(req.params.id, req.body.message || req.body, (req as any).admin?.id);
      res.status(201).json({ success: true, data });
    } catch (error: any) { res.status(400).json({ success: false, message: error.message }); }
  }
  async getAll(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.id;
      const data = await this.supportService.getAll({ ...req.query, userId });
      res.json({ success: true, data });
    } catch (error: any) { res.status(500).json({ success: false, message: error.message }); }
  }
  async getById(req: Request, res: Response) {
    try { const data = await this.supportService.getById(req.params.id, (req as any).user?.id, !!(req as any).admin); res.json({ success: true, data }); }
    catch (error: any) { res.status(404).json({ success: false, message: error.message }); }
  }
  async create(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.id;
      const data = await this.supportService.create({ ...req.body, userId });
      res.status(201).json({ success: true, data });
    } catch (error: any) { res.status(400).json({ success: false, message: error.message }); }
  }
  async update(req: Request, res: Response) {
    try { const data = await this.supportService.update(req.params.id, req.body, (req as any).admin?.id); res.json({ success: true, data }); }
    catch (error: any) { res.status(400).json({ success: false, message: error.message }); }
  }
  async addMessage(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.id;
      const data = await this.supportService.addMessage({ ...req.body, ticketId: req.params.id, senderId: userId, senderType: 'user' });
      res.status(201).json({ success: true, data });
    } catch (error: any) { res.status(400).json({ success: false, message: error.message }); }
  }
}
