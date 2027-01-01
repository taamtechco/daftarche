import { Controller, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import * as crypto from 'node:crypto';
import { SmsService } from './sms.service.js';
import { singleLine } from '../../common/utils.js';
import { ApiError } from '../../common/api-error.js';

@Controller('api/cron')
export class CronSmsController {
  constructor(private readonly sms: SmsService) {}
  @Post('sms')
  async cron(@Req() req: Request, @Res() res: Response) {
    const secret = singleLine(process.env.CRON_SECRET || '');
    if (!secret) throw new ApiError(503, 'CRON_SECRET روی سرور تنظیم نشده است.');
    const header = singleLine(req.headers.authorization || '').replace(/^Bearer\\s+/i, '');
    const given = singleLine(header || (req.query as any)?.token || '');
    const a = Buffer.from(given);
    const b = Buffer.from(secret);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new ApiError(401, 'توکن کرون درست نیست.');
    const result = await this.sms.dispatch(50);
    return res.status(200).json({ ok: true, result, sms: this.sms.config() });
  }
}