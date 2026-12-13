import 'dotenv/config';
import http from 'http';
import app from './app';
import { config } from './config/app.config';
import { startRoundClosureJob } from './jobs/round-closure.job';
import { startScheduledPushJob } from './jobs/scheduled-push.job';

const server = http.createServer(app);

server.listen(config.port, () => {
  console.log(`Server running on port ${config.port} in ${config.nodeEnv} mode`);
  console.log(`API: http://localhost:${config.port}/api/v1`);

  // Persist each market as closed once its configured game closing time passes.
  startRoundClosureJob(30_000);
  startScheduledPushJob(30_000);
});
