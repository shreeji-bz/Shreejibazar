import { Router } from 'express';
import { BannerController } from './controllers/banner.controller';
import { BannerService } from './services/banner.service';
import { BannerRepository } from './repositories/banner.repository';
import { authenticateAdmin } from '../../common/middleware/admin.middleware';
import { authenticateToken } from '../../common/middleware/auth.middleware';

export class BannersModule {
  public router = Router();
  public adminRouter = Router();

  constructor() {
    const repository = new BannerRepository();
    const service = new BannerService(repository);
    this.router.use(authenticateToken);
    new BannerController(service, this.router);
    this.adminRouter.use(authenticateAdmin);
    new BannerController(service, this.adminRouter, true);
  }
}
