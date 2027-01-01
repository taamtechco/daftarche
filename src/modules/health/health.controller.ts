import { Controller, Get, Res } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Controller()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}
  @Get('healthz')
  async healthz(@Res() res: any) {
    await this.prisma.execute({ sql: 'SELECT 1 AS ok' });
    return res.send({ ok: true });
  }
}