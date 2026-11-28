import { Router } from 'express';
import { ReferralsController } from './controllers/referrals.controller';
import { ReferralsService } from './services/referrals.service';
import { ReferralsRepository } from './repositories/referrals.repository';
import { authenticateAdmin } from '../../common/middleware/admin.middleware';
import { authenticateToken } from '../../common/middleware/auth.middleware';

export class ReferralsModule {
  public router = Router();
  public adminRouter = Router();

  constructor() {
    const referralsRepo = new ReferralsRepository();
    const service = new ReferralsService(referralsRepo);

    // Register authentication before controller routes so every user endpoint
    // is protected. The controller binds only the routes intended for that API.
    this.router.use(authenticateToken);
    new ReferralsController(service, this.router);

    // The admin router lists all referrals and also has its own guard. The app
    // mounts it behind authenticateAdmin as well, so standalone module use is safe.
    this.adminRouter.use(authenticateAdmin);
    new ReferralsController(service, this.adminRouter, true);
  }
}
