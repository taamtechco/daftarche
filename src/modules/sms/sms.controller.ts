import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { SmsService } from './sms.service.js';
import { SpacesService } from '../spaces/spaces.service.js';
import { AuthGuard } from '../../common/guards/auth.guard.js';

@Controller('api/sms')
@UseGuards(AuthGuard)
export class SmsController {
  constructor(private readonly sms: SmsService, private readonly spaces: SpacesService) {}
  @Get() async list(@Query('space') space: any, @Query('status') status: any, @Query('contact_id') contactId: any, @Req() req: Request, @Res() res: Response) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const messages = await this.sms.list(s, status || 'all', contactId);
    return res.json({ space: s.key, messages, count: messages.length, sms: this.sms.config() });
  }
  @Post() async create(@Body() body: any, @Query('space') space: any, @Req() req: Request, @Res() res: Response) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const message = await this.sms.create(s, body, (req as any).user.id);
    return res.status(201).json({ message, sms: this.sms.config() });
  }
  @Get(':id') async get(@Param('id') id: string, @Query('space') space: any, @Req() req: Request, @Res() res: Response) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const message = await this.sms.get(s, Number(id));
    return res.status(200).json({ message, sms: this.sms.config() });
  }
  @Patch(':id') async update(@Param('id') id: string, @Body() body: any, @Query('space') space: any, @Req() req: Request, @Res() res: Response) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const message = await this.sms.update(s, Number(id), body);
    return res.status(200).json({ message, sms: this.sms.config() });
  }
  @Post(':id/cancel') async cancel(@Param('id') id: string, @Query('space') space: any, @Req() req: Request, @Res() res: Response) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const message = await this.sms.cancel(s, Number(id));
    return res.status(200).json({ message });
  }
  @Post(':id/retry') async retry(@Param('id') id: string, @Body() body: any, @Query('space') space: any, @Req() req: Request, @Res() res: Response) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const message = await this.sms.retry(s, Number(id), body || {});
    return res.status(200).json({ message, sms: this.sms.config() });
  }
  @Post(':id/sent') async markSent(@Param('id') id: string, @Body() body: any, @Query('space') space: any, @Req() req: Request, @Res() res: Response) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const message = await this.sms.markSent(s, Number(id), body || {});
    return res.status(200).json({ message });
  }
  @Post(':id/failed') async markFailed(@Param('id') id: string, @Body() body: any, @Query('space') space: any, @Req() req: Request, @Res() res: Response) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const message = await this.sms.markFailed(s, Number(id), body || {});
    return res.status(200).json({ message });
  }
  @Post('dispatch') async dispatch(@Req() req: Request, @Res() res: Response) {
    const result = await this.sms.dispatch(50);
    return res.status(200).json({ result, sms: this.sms.config() });
  }
  @Delete(':id') async remove(@Param('id') id: string, @Query('space') space: any, @Req() req: Request, @Res() res: Response) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    await this.sms.remove(s, Number(id));
    return res.json({ ok: true });
  }
}