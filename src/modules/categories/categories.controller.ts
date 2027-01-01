import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { CategoriesService } from './categories.service.js';
import { SpacesService } from '../spaces/spaces.service.js';
import { AuthGuard } from '../../common/guards/auth.guard.js';

@Controller('api/categories')
@UseGuards(AuthGuard)
export class CategoriesController {
  constructor(private readonly categories: CategoriesService, private readonly spaces: SpacesService) {}

  @Get()
  async list(@Query('space') space: any, @Query('kind') kind: any, @Query('q') q: any, @Req() req: any, @Res() res: any) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const list = await this.categories.list(s, kind, q);
    return res.send({ space: s.key, categories: list, count: list.length });
  }

  @Post()
  async create(@Body() body: any, @Query('space') space: any, @Req() req: any, @Res() res: any) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const category = await this.categories.create(s, body, (req as any).user.id);
    return res.status(201).send({ category });
  }

  @Get(':id')
  async get(@Param('id') id: string, @Query('space') space: any, @Req() req: any, @Res() res: any) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const category = await this.categories.get(s, Number(id));
    return res.send({ category });
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() body: any, @Query('space') space: any, @Req() req: any, @Res() res: any) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    const category = await this.categories.update(s, Number(id), body);
    return res.send({ category });
  }

  @Delete(':id')
  async remove(@Param('id') id: string, @Query('space') space: any, @Req() req: any, @Res() res: any) {
    const s = await this.spaces.resolveSpace((req as any).user, space);
    await this.categories.delete(s, Number(id));
    return res.status(200).send({ ok: true });
  }
}