import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import fastifyStatic from '@fastify/static';
import { AppModule } from './app.module.js';
import { ApiExceptionFilter } from './common/filters/api-exception.filter.js';
import { SmsService } from './modules/sms/sms.service.js';
import * as path from 'node:path';

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter());
  app.useGlobalFilters(new ApiExceptionFilter());

  const fastify = app.getHttpAdapter().getInstance();

  fastify.addHook('onRequest', async (req: any, reply: any) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('Referrer-Policy', 'same-origin');
    reply.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    reply.header('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
  });

  fastify.addHook('onRequest', async (req: any, reply: any) => {
    const urlPath = String(req.url || '').split('?')[0];
    if (!urlPath.startsWith('/api')) return;
    reply.header('Cache-Control', 'no-store');
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return;
    if (req.headers.authorization) return;
    if (!req.headers.origin) return;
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
      reply.code(403).send({ error: 'درخواست از مبدأ نامعتبر رد شد.' });
      return reply;
    }
  });

  const sms = app.get(SmsService);
  const dispatch = () => sms.dispatch(50).catch((error: any) => console.error('[daftarche] sms dispatch:', error));
  const timer = setInterval(dispatch, 30000);
  timer.unref?.();
  dispatch();

  const PUBLIC_DIR = path.join(process.cwd(), 'public');
  await app.register(fastifyStatic, {
    root: PUBLIC_DIR,
    prefix: '/',
    index: false,
    wildcard: false,
    setHeaders(res: any, filePath: string) {
      if (filePath.endsWith('sw.js')) { res.header('Cache-Control', 'no-cache'); res.header('Service-Worker-Allowed', '/'); }
      else if (/\.(woff2|png|svg|ico|webmanifest)$/.test(filePath)) { res.header('Cache-Control', 'public, max-age=86400'); }
      else { res.header('Cache-Control', 'no-cache'); }
    },
  });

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