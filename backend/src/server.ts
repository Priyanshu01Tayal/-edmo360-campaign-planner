import { connectDatabase, disconnectDatabase } from './config/db';
import { env } from './config/env';
import { createMongoRepositories } from './repositories/mongoRepositories';
import { createApp } from './app';
import { seedDemoUsers } from './scripts/seedUsers';

async function bootstrap(): Promise<void> {
  await connectDatabase(env.mongodbUri);
  const repos = createMongoRepositories();

  // Ensure demo users exist in database on startup (idempotent)
  await seedDemoUsers(repos);

  const app = createApp({ repos });
  const server = app.listen(env.port, () => {
    console.log(
      `[EDMO 360] Connected University API running on http://localhost:${env.port} (${env.nodeEnv}, generator=${env.textGenerator})`
    );
  });

  const shutdown = async () => {
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[EDMO 360] Failed to start server:', err);
  process.exit(1);
});
