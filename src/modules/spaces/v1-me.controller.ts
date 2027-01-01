import { Controller, Get, Req, Res, UseGuards } from '@nestjs/common';
import { TeamsService } from './teams.service.js';
import { AuthGuard } from '../../common/guards/auth.guard.js';

@Controller('api/v1')
@UseGuards(AuthGuard)
export class V1MeController {
  constructor(private readonly teams: TeamsService) {}
  @Get('me')
  async me(@Req() req: any, @Res() res: any) {
    const user = (req as any).user;
    const spaces = await this.teams.listSpaces(Number(user.id));
    return res.send({ user: { id: Number(user.id), name: user.name, email: user.email, created_at: user.created_at }, spaces });
  }
}