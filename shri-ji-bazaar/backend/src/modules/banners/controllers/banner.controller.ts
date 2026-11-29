import { Request, Response } from 'express';
import { BannerService } from '../services/banner.service';
import { bannerImageUpload } from '../banner-upload.middleware';

export class BannerController {
  constructor(private bannerService: BannerService, private router: any, private isAdmin = false) {
    this.initializeRoutes();
  }
  initializeRoutes() {
    this.router.get('/', this.getAll.bind(this));
    if (!this.isAdmin) return;
    this.router.post('/upload', bannerImageUpload.single('image'), this.uploadImage.bind(this));
    this.router.get('/:id', this.getById.bind(this));
    this.router.post('/', this.create.bind(this));
    this.router.patch('/:id', this.update.bind(this));
    this.router.delete('/:id', this.delete.bind(this));
  }
  async getAll(req: Request, res: Response) {
    try {
      const options = this.isAdmin ? req.query : { ...req.query, status: 'active' };
      const data = await this.bannerService.getAll(options);
      res.json({ success: true, ...data });
    }
    catch (error: any) { res.status(500).json({ success: false, message: error.message }); }
  }
  async uploadImage(req: Request, res: Response) {
    try {
      if (!req.file) {
        res.status(400).json({ success: false, message: 'Choose an image to upload' });
        return;
      }
      const imageUrl = await this.bannerService.uploadImage(req.file);
      res.status(201).json({ success: true, data: { imageUrl } });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message || 'Banner image upload failed' });
    }
  }
  async getById(req: Request, res: Response) {
    try { const data = await this.bannerService.getById(req.params.id); res.json({ success: true, data }); }
    catch (error: any) { res.status(404).json({ success: false, message: error.message }); }
  }
  async create(req: Request, res: Response) {
    try { const data = await this.bannerService.create(req.body); res.status(201).json({ success: true, data }); }
    catch (error: any) { res.status(400).json({ success: false, message: error.message }); }
  }
  async update(req: Request, res: Response) {
    try { const data = await this.bannerService.update(req.params.id, req.body); res.json({ success: true, data }); }
    catch (error: any) { res.status(400).json({ success: false, message: error.message }); }
  }
  async delete(req: Request, res: Response) {
    try { await this.bannerService.delete(req.params.id); res.json({ success: true, message: 'Banner deleted' }); }
    catch (error: any) { res.status(400).json({ success: false, message: error.message }); }
  }
}
