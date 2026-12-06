import { Router } from 'express';
import { SettingsController } from './controllers/settings.controller';
import { SettingsService } from './services/settings.service';
import { SettingsRepository } from './repositories/settings.repository';
import { authenticateAdmin } from '../../common/middleware/admin.middleware';

export class SettingsModule {
  public router = Router();
  public adminRouter = Router();
  public publicRouter = Router();

  constructor() {
    const repository = new SettingsRepository();
    const service = new SettingsService(repository);
    const ctrl = new SettingsController(service);
    this.adminRouter.use(authenticateAdmin);
    this.publicRouter.get('/contact', ctrl.getPublic.bind(ctrl));
    for (const router of [this.router, this.publicRouter, this.adminRouter]) {
      router.get('/', ctrl.getAll.bind(ctrl));
      router.get('/:key', ctrl.getByKey.bind(ctrl));
    }
    this.adminRouter.put('/:key', ctrl.updateSetting.bind(ctrl));
    this.adminRouter.put('/', ctrl.updateMultiple.bind(ctrl));
  }
}
