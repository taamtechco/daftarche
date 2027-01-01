import { Body, Controller, Delete, Get, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { TokensService } from './tokens.service.js';
import { AuthGuard } from '../../common/guards/auth.guard.js';

@Controller('api/tokens')
@UseGuards(AuthGuard)
export class TokensController {
  constructor(private readonly tokens: TokensService) {}
  @Get() async list(@Req() req: Request, @Res() res: Response) { const list = await this.tokens.list((req as any).user.id); return res.json({ tokens: list }); }
  @Post() async create(@Body() body: any, @Req() req: Request, @Res() res: Response) { const result = await this.tokens.create((req as any).user.id, body?.name); return res.status(201).json(result); }
  @Delete(':id') async remove(@Param('id') id: string, @Req() req: Request, @Res() res: Response) { await this.tokens.revoke((req as any).user.id, Number(id)); return res.json({ ok: true }); }
}