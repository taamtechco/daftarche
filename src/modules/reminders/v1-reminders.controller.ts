import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { RemindersService } from './reminders.service.js';
import { SpacesService } from '../spaces/spaces.service.js';
import { AuthGuard } from '../../common/guards/auth.guard.js';

@Controller('api/v1/reminders')
@UseGuards(AuthGuard)
export class V1RemindersController {
  constructor(private readonly reminders: RemindersService, private readonly spaces: SpacesService) {}
  @Get() async list(@Query('space') space: any, @Query('status') status: any, @Req() req: any, @Res() res: any) { const s = await this.spaces.resolveSpace((req as any).user, space); const list = await this.reminders.list(s, status || 'all'); return res.send({ space: s.key, reminders: list, count: list.length }); }
  @Post() async create(@Body() body: any, @Query('space') space: any, @Req() req: any, @Res() res: any) { const s = await this.spaces.resolveSpace((req as any).user, space); const reminder = await this.reminders.create(s, body, (req as any).user.id); return res.status(201).send({ reminder }); }
  @Patch(':id') async update(@Param('id') id: string, @Body() body: any, @Query('space') space: any, @Req() req: any, @Res() res: any) { const s = await this.spaces.resolveSpace((req as any).user, space); const reminder = await this.reminders.update(s, Number(id), body); return res.send({ reminder }); }
  @Delete(':id') async remove(@Param('id') id: string, @Query('space') space: any, @Req() req: any, @Res() res: any) { const s = await this.spaces.resolveSpace((req as any).user, space); await this.reminders.delete(s, Number(id)); return res.status(200).send({ ok: true }); }
}