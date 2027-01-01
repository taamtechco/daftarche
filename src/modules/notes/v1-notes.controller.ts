import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { NotesService } from './notes.service.js';
import { SpacesService } from '../spaces/spaces.service.js';
import { AuthGuard } from '../../common/guards/auth.guard.js';

@Controller('api/v1/notes')
@UseGuards(AuthGuard)
export class V1NotesController {
  constructor(private readonly notes: NotesService, private readonly spaces: SpacesService) {}
  @Get() async list(@Query('space') space: any, @Req() req: Request, @Res() res: Response) { const s = await this.spaces.resolveSpace((req as any).user, space); const notes = await this.notes.list(s); return res.json({ space: s.key, notes, count: notes.length }); }
  @Post() async create(@Body() body: any, @Query('space') space: any, @Req() req: Request, @Res() res: Response) { const s = await this.spaces.resolveSpace((req as any).user, space); const note = await this.notes.create(s, body, (req as any).user.id); return res.status(201).json({ note }); }
  @Get(':id') async get(@Param('id') id: string, @Query('space') space: any, @Req() req: Request, @Res() res: Response) { const s = await this.spaces.resolveSpace((req as any).user, space); const note = await this.notes.get(s, Number(id)); return res.json({ note }); }
  @Patch(':id') async update(@Param('id') id: string, @Body() body: any, @Query('space') space: any, @Req() req: Request, @Res() res: Response) { const s = await this.spaces.resolveSpace((req as any).user, space); const note = await this.notes.update(s, Number(id), body); return res.json({ note }); }
  @Delete(':id') async remove(@Param('id') id: string, @Query('space') space: any, @Req() req: Request, @Res() res: Response) { const s = await this.spaces.resolveSpace((req as any).user, space); await this.notes.delete(s, Number(id)); return res.status(204).end(); }
}