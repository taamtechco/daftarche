import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';
import { PrismaService } from '../../prisma/prisma.service.js';

@Controller()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}
  @Get('healthz')
  async healthz(@Res() res: Response) {
    await this.prisma.execute({ sql: 'SELECT 1 AS ok' });
    return res.json({ ok: true });
  }
}