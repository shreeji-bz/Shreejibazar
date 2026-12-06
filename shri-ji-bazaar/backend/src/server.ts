import 'dotenv/config';
import http from 'http';
import app from './app';
import { config } from './config/app.config';
import { startWithdrawalExpiryJob } from './jobs/withdrawal-expiry.job';
import { startRoundClosureJob } from './jobs/round-closure.job';
import { startScheduledPushJob } from './jobs/scheduled-push.job';

const server = http.createServer(app);

server.listen(config.port, () => {
  console.log(`Server running on port ${config.port} in ${config.nodeEnv} mode`);
  console.log(`API: http://localhost:${config.port}/api/v1`);

  // Persist each market as closed once its configured game closing time passes.
  startRoundClosureJob(30_000);
  startScheduledPushJob(30_000);

  // Expire pending withdrawals after the daily 1:00 PM India-time cutoff.
  // Disable with env WITHDRAWAL_EXPIRY_DISABLED=1 if an external cron calls
  // POST /admin/payments/withdrawals/run-expiry instead.
  if (process.env.WITHDRAWAL_EXPIRY_DISABLED !== '1') {
    startWithdrawalExpiryJob(60_000);
  }
});
