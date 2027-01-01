import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ApiExceptionFilter } from './common/filters/api-exception.filter.js';
import { setLegacyApp } from './legacy.js';
import { openDatabase } from '../db.js';
import { makeApp } from '../server.js';

async function bootstrap() {
  const db: any = await openDatabase();
  const legacyApp: any = makeApp(db);
  setLegacyApp(legacyApp);

  const app = await NestFactory.create(AppModule);
  app.useGlobalFilters(new ApiExceptionFilter());

  // CSRF protection for cookie-authenticated writes (mirrors the legacy Express app).
  app.use('/api', (req: any, res: any, next: any) => {
    res.setHeader('Cache-Control', 'no-store');
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.headers.authorization && req.headers.origin) {
      let originHost = '';
      try { originHost = new URL(req.headers.origin).host.toLowerCase(); } catch { originHost = ''; }
      const allowedHosts = new Set<string>();
      const addHost = (value: any) => {
        const host = String(value || '').split(',')[0].trim().toLowerCase();
        if (host) allowedHosts.add(host);
      };
      addHost(req.headers['x-forwarded-host']);
      addHost(req.headers.host);
      try { if (process.env.PUBLIC_BASE_URL) addHost(new URL(process.env.PUBLIC_BASE_URL).host); } catch {}
      for (const item of String(process.env.ALLOWED_ORIGINS || '').split(',')) {
        try { if (item.trim()) addHost(new URL(item.trim()).host); } catch {}
      }
      const browserSameOrigin = String(req.headers['sec-fetch-site'] || '').toLowerCase() === 'same-origin';
      if (!originHost || (!allowedHosts.has(originHost) && !browserSameOrigin)) {
        return res.status(403).json({ error: 'درخواست از مبدأ نامعتبر رد شد.' });
      }
    }
    next();
  });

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