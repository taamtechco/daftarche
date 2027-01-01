import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ApiExceptionFilter } from './common/filters/api-exception.filter.js';
import { SmsService } from './modules/sms/sms.service.js';
import * as express from 'express';
import * as path from 'node:path';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalFilters(new ApiExceptionFilter());

  app.use((req: any, res: any, next: any) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    next();
  });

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

  const sms = app.get(SmsService);
  const dispatch = () => sms.dispatch(50).catch((error: any) => console.error('[daftarche] sms dispatch:', error));
  const timer = setInterval(dispatch, 30000);
  timer.unref?.();
  dispatch();

  const PUBLIC_DIR = path.join(process.cwd(), 'public');
  app.use(express.static(PUBLIC_DIR, {
    setHeaders(res, filePath) {
      if (filePath.endsWith('sw.js')) { res.setHeader('Cache-Control', 'no-cache'); res.setHeader('Service-Worker-Allowed', '/'); }
      else if (/\.(woff2|png|svg|ico|webmanifest)$/.test(filePath)) { res.setHeader('Cache-Control', 'public, max-age=86400'); }
      else { res.setHeader('Cache-Control', 'no-cache'); }
    },
  }));

  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';
  await app.listen(port, host);
  console.log(`[daftarche] listening on http://${host}:${port}`);

  const shutdown = async () => {
    try { await app.close(); } catch {}
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

bootstrap().catch((error) => {
  console.error('[daftarche] failed to start:', error);
  process.exit(1);
});