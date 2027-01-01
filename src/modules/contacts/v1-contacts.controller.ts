import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ContactsService } from './contacts.service.js';
import { SpacesService } from '../spaces/spaces.service.js';
import { AuthGuard } from '../../common/guards/auth.guard.js';

@Controller('api/v1/contacts')
@UseGuards(AuthGuard)
export class V1ContactsController {
  constructor(private readonly contacts: ContactsService, private readonly spaces: SpacesService) {}

  @Get()
  async list(@Query('space') space: any, @Query('q') q: any, @Req() req: Request, @Res() res: Response) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const list = await this.contacts.list(s, q);
    return res.json({ space: s.key, contacts: list, count: list.length });
  }

  @Post()
  async create(@Body() body: any, @Query('space') space: any, @Req() req: Request, @Res() res: Response) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const contact = await this.contacts.create(s, body, (req as any).user.id);
    return res.status(201).json({ contact });
  }

  @Get(':id')
  async get(@Param('id') id: string, @Query('space') space: any, @Req() req: Request, @Res() res: Response) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const contact = await this.contacts.get(s, Number(id));
    return res.json({ contact });
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() body: any, @Query('space') space: any, @Req() req: Request, @Res() res: Response) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const contact = await this.contacts.update(s, Number(id), body);
    return res.json({ contact });
  }

  @Delete(':id')
  async remove(@Param('id') id: string, @Query('space') space: any, @Req() req: Request, @Res() res: Response) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    await this.contacts.delete(s, Number(id));
    return res.json({ ok: true });
  }
}