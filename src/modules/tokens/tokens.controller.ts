import { Body, Controller, Delete, Get, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import { TokensService } from './tokens.service.js';
import { AuthGuard } from '../../common/guards/auth.guard.js';

@Controller('api/tokens')
@UseGuards(AuthGuard)
export class TokensController {
  constructor(private readonly tokens: TokensService) {}
  @Get() async list(@Req() req: any, @Res() res: any) { const list = await this.tokens.list((req as any).user.id); return res.send({ tokens: list }); }
  @Post() async create(@Body() body: any, @Req() req: any, @Res() res: any) { const result = await this.tokens.create((req as any).user.id, body?.name); return res.status(201).send(result); }
  @Delete(':id') async remove(@Param('id') id: string, @Req() req: any, @Res() res: any) { await this.tokens.revoke((req as any).user.id, Number(id)); return res.send({ ok: true }); }
}