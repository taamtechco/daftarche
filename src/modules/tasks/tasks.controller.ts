import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { TasksService } from './tasks.service.js';
import { SpacesService } from '../spaces/spaces.service.js';
import { AuthGuard } from '../../common/guards/auth.guard.js';

@Controller('api/tasks')
@UseGuards(AuthGuard)
export class TasksController {
  constructor(private readonly tasks: TasksService, private readonly spaces: SpacesService) {}
  @Get() async list(@Query('space') space: any, @Query('status') status: any, @Query('q') q: any, @Query('project_id') projectId: any, @Query('category_id') categoryId: any, @Query('tag') tag: any, @Req() req: Request, @Res() res: Response) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const list = await this.tasks.list(s, { status, q, projectId, categoryId, tag });
    return res.json({ space: s.key, tasks: list, count: list.length });
  }
  @Post() async create(@Body() body: any, @Query('space') space: any, @Req() req: Request, @Res() res: Response) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const task = await this.tasks.create(s, body, (req as any).user.id);
    return res.status(201).json({ task });
  }
  @Get(':id') async get(@Param('id') id: string, @Query('space') space: any, @Req() req: Request, @Res() res: Response) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const task = await this.tasks.get(s, Number(id));
    return res.json({ task });
  }
  @Patch(':id') async update(@Param('id') id: string, @Body() body: any, @Query('space') space: any, @Req() req: Request, @Res() res: Response) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const result = await this.tasks.update(s, Number(id), body, (req as any).user.id, body?.sms_sender);
    return res.json(result);
  }
  @Delete(':id') async remove(@Param('id') id: string, @Query('space') space: any, @Req() req: Request, @Res() res: Response) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    await this.tasks.delete(s, Number(id));
    return res.status(200).json({ ok: true });
  }
}