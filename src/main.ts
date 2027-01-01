import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { openDatabase } from '../db.js';
import { makeApp } from '../server.js';

async function bootstrap() {
  const db: any = await openDatabase();
  const legacyApp: any = makeApp(db);
  const app = await NestFactory.create(AppModule);
  // Legacy Express app handles the routes not yet migrated to Nest modules.
  app.use((req: any, res: any, next: any) => legacyApp(req, res, next));

  const dispatch = legacyApp?.locals?.dispatchDueSms;
  if (typeof dispatch === 'function') {
    const timer = setInterval(() => {
      dispatch(50).catch((error: any) => console.error('[daftarche] sms dispatch:', error));
    }, 30000);
    timer.unref?.();
    dispatch(50).catch((error: any) => console.error('[daftarche] sms dispatch:', error));
  }

  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';
  await app.listen(port, host);
  console.log(`[daftarche] listening on http://${host}:${port}`);

  const shutdown = async () => {
    try { await db.close?.(); } catch {}
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

bootstrap().catch((error) => {
  console.error('[daftarche] failed to start:', error);
  process.exit(1);
});