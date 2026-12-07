import { auditAdminRequest } from './common/middleware/audit.middleware';
import express, { type Express, type Request, type Response, Router } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import { config } from './config/app.config';
import { connectRedis } from './config/redis.config';
import { supabase } from './config/database.config';

// Route modules
import { AuthModule } from './modules/auth/module';
import { UsersModule } from './modules/users/module';
import { GamesModule } from './modules/games/module';
import { RoundsModule } from './modules/rounds/module';
import { ResultsModule } from './modules/results/module';
import { ActivitiesModule } from './modules/activities/module';
import { PointsModule } from './modules/points/module';
import { BonusesModule } from './modules/bonuses/module';
import { ReferralsModule } from './modules/referrals/module';
import { NotificationsModule } from './modules/notifications/module';
import { SupportModule } from './modules/support/module';
import { BannersModule } from './modules/banners/module';
import { SettingsModule } from './modules/settings/module';
import { AdminModule } from './modules/admin/module';
import { WagersModule } from './modules/wagers/module';
import { PaymentsModule } from './modules/payments/module';
import { SettlementsModule } from './modules/settlements/module';

// Middleware
import { authenticateToken } from './common/middleware/auth.middleware';
import { authenticateAdmin } from './common/middleware/admin.middleware';
import { errorHandler } from './common/middleware/error.middleware';
import { settingsMiddleware } from './common/middleware/settings.middleware';
import { maintenanceModeMiddleware } from './common/middleware/maintenance.middleware';

dotenv.config();

const app: Express = express();

// Security
app.use(helmet());

// CORS — CORS_ORIGIN may be a comma-separated list (e.g. the admin panel's
// localhost origin for local dev + the LAN origin when opened from other
// devices on the same network).
app.use(cors({
  // '*' (the default) reflects the requesting origin; a comma list is split
  // into explicit allowed origins.
  origin: config.corsOrigin === '*' || !config.corsOrigin
    ? true
    : config.corsOrigin.split(',').map((s) => s.trim()),
  credentials: true,
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Emit only slow API requests so hosted-server logs can separate backend time
// from the end-to-end duration reported by the mobile client.
app.use((req, res, next) => {
  if (!req.path.startsWith('/api/v1/')) {
    next();
    return;
  }

  const startedAt = process.hrtime.bigint();
  res.once('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    if (durationMs >= 500) {
      console.warn(
        `[slow-api] ${req.method} ${req.path} ${res.statusCode} ${durationMs.toFixed(0)}ms`,
      );
    }
  });
  next();
});

// Settings cache for global feature flags
app.use(settingsMiddleware);

// Serve uploaded files
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// Logging
app.use(morgan('dev'));

// Health check
app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), environment: config.nodeEnv });
});

// API v1 routes
const apiRouter = Router();

// Public routes
const authModule = new AuthModule();
apiRouter.use('/auth', authModule.router);

// System status (public - needed for splash screen maintenance check AND
// the "Update App" APK check: admins manage the APK via the admin panel's
// Apk Manager -> settings keys app.apk_url / app.apk_version /
// app.apk_changelog / force_update).
apiRouter.get('/system/status', async (_req: Request, res: Response) => {
  try {
    const { data, error } = await supabase
      .from('settings')
      .select('key, value')
      .in('key', [
        'maintenance_mode',
        'maintenance_message',
        'latest_version',
        'force_update',
        'force_update_apk',
        'app.apk_url',
        'app.apk_version',
        'app.apk_changelog',
      ]);

    if (error) {
      res.json({
        success: true,
        data: {
          maintenance_mode: false,
          maintenance_message: null,
          latest_version: '1.0.0',
          force_update: false,
          apk_url: null,
          apk_version: null,
          apk_changelog: null,
        },
      });
      return;
    }

    const settings: Record<string, any> = {};
    (data || []).forEach((row: any) => {
      settings[row.key] = row.value;
    });

    res.json({
      success: true,
      data: {
        maintenance_mode: settings.maintenance_mode === true || settings.maintenance_mode === 'true',
        maintenance_message: settings.maintenance_message || null,
        // The APK Manager keys win when present (admins use Apk Manager in
        // the panel); latest_version/force_update remain as legacy fallbacks.
        latest_version: settings['app.apk_version'] || settings.latest_version || '1.0.0',
        force_update:
          settings.force_update === true ||
          settings.force_update === 'true' ||
          settings['force_update_apk'] === true ||
          settings['force_update_apk'] === 'true',
        apk_url: settings['app.apk_url'] || null,
        apk_version: settings['app.apk_version'] || settings.latest_version || null,
        apk_changelog: settings['app.apk_changelog'] || null,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Admin routes (no maintenance check so admins can access during maintenance)
const adminModule = new AdminModule();
const paymentsModule = new PaymentsModule();
const gamesModule = new GamesModule();
const roundsModule = new RoundsModule();
const sharedWagersModule = new WagersModule();
const resultsModule = new ResultsModule();
const bannersModule = new BannersModule();
const settingsModule = new SettingsModule();
const activitiesModule = new ActivitiesModule();
const pointsModule = new PointsModule();
const notificationsModule = new NotificationsModule();
const referralsModule = new ReferralsModule();

// Auto-settlement + date-wise round advance: when a round's result is declared
// the round's open wagers are settled (winners paid) and the next day's round
// is opened for that game.
roundsModule.service.setSettleRound((roundId, result) =>
  sharedWagersModule.service.settleRound(roundId, result)
);
apiRouter.use('/admin', auditAdminRequest);
apiRouter.use('/admin/auth', adminModule.publicRouter);
apiRouter.use('/admin/wagers', authenticateAdmin, sharedWagersModule.adminRouter);
apiRouter.use('/admin/payments', authenticateAdmin, paymentsModule.adminRouter);
apiRouter.use('/admin/referrals', referralsModule.adminRouter);
apiRouter.use('/admin/games', authenticateAdmin, gamesModule.adminRouter);
apiRouter.use('/admin/users', authenticateAdmin, new UsersModule().adminRouter);
apiRouter.use('/admin/rounds', authenticateAdmin, roundsModule.adminRouter);
apiRouter.use('/admin/results', authenticateAdmin, resultsModule.adminRouter);
apiRouter.use('/admin/banners', bannersModule.adminRouter);
apiRouter.use('/admin/settings', authenticateAdmin, settingsModule.adminRouter);
apiRouter.use('/admin/activities', authenticateAdmin, activitiesModule.adminRouter);
apiRouter.use('/admin/points', pointsModule.adminRouter);
apiRouter.use('/admin/notifications', authenticateAdmin, notificationsModule.adminRouter);
apiRouter.use('/admin/bonuses', authenticateAdmin, new BonusesModule().adminRouter);
apiRouter.use('/admin/support', authenticateAdmin, new SupportModule().adminRouter);
apiRouter.use('/admin', authenticateAdmin, adminModule.protectedRouter);

// Gateway callbacks must remain reachable during maintenance and must not be
// covered by user authentication. IMB calls these server-to-server URLs.
apiRouter.use('/payments/imb/callback', paymentsModule.imbRouter);
apiRouter.use('/payments/imb/webhook', paymentsModule.imbRouter);

// Maintenance mode check for user-facing routes (after gateway callbacks).
apiRouter.use(maintenanceModeMiddleware);

// Protected user routes
apiRouter.use('/users', authenticateToken, new UsersModule().router);
apiRouter.use('/games', authenticateToken, new GamesModule().router);
apiRouter.use('/rounds', authenticateToken, roundsModule.router);
// Results - public read access
apiRouter.use('/results', new ResultsModule().router);
apiRouter.use('/results', authenticateToken, new ResultsModule().router);
apiRouter.use('/activities', authenticateToken, new ActivitiesModule().router);
apiRouter.use('/points', authenticateToken, new PointsModule().router);
apiRouter.use('/bonuses', authenticateToken, new BonusesModule().router);
apiRouter.use('/referrals', referralsModule.router);
apiRouter.use('/notifications', authenticateToken, new NotificationsModule().router);
apiRouter.use('/support', authenticateToken, new SupportModule().router);
apiRouter.use('/banners', bannersModule.router);
apiRouter.use('/settings/public', new SettingsModule().publicRouter);
apiRouter.use('/settings', authenticateToken, new SettingsModule().router);
apiRouter.use('/wagers', authenticateToken, new WagersModule().router);
apiRouter.use('/payments', authenticateToken, paymentsModule.router);
apiRouter.use('/settlements', authenticateToken, new SettlementsModule().router);

app.use('/api/v1', apiRouter);

// 404 handler
app.use((_req: Request, res: Response) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// Error handler (must be last)
app.use(errorHandler);

export default app;
