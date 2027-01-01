import { Body, Controller, Delete, Get, Param, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { SpacesService } from './spaces.service.js';
import { ApiError } from '../../common/api-error.js';
import { TeamsService } from './teams.service.js';
import { AuthGuard } from '../../common/guards/auth.guard.js';

@Controller()
export class SpacesController {
  constructor(private readonly spaces: SpacesService, private readonly teams: TeamsService) {}

  @Get('api/bootstrap')
  @UseGuards(AuthGuard)
  async bootstrap(@Req() req: any, @Res() res: any) {
    const user = (req as any).user;
    const spaces = await this.teams.listSpaces(Number(user.id));
    const pending = await this.teams.pendingInvitesForUser(user);
    return res.send({ user: { id: Number(user.id), name: user.name, email: user.email, created_at: user.created_at }, spaces, pending_invites: pending });
  }

  @Get('api/invites/:token')
  async invitePreview(@Param('token') token: string, @Res() res: any) {
    const invite = await this.teams.inviteByToken(token);
    if (!invite) throw new ApiError(404, 'دعوت‌نامه پیدا نشد.');
    const blocked = this.teams.inviteBlockReason(invite);
    if (blocked) throw new ApiError(blocked.status, blocked.message);
    return res.send({ team_name: invite.team_name, email: invite.email, invited_by_name: invite.invited_by_name, expires_at: new Date(Number(invite.expires_at)).toISOString() });
  }

  @Post('api/invites/:token/accept')
  @UseGuards(AuthGuard)
  async acceptInvite(@Param('token') token: string, @Req() req: any, @Res() res: any) {
    const user = (req as any).user;
    const result = await this.teams.acceptInvite(Number(user.id), user.email, token);
    return res.status(200).send(result);
  }

  @Post('api/teams')
  @UseGuards(AuthGuard)
  async createTeam(@Body() body: any, @Req() req: any, @Res() res: any) {
    const user = (req as any).user;
    const result = await this.teams.createTeam(Number(user.id), body?.name);
    return res.status(201).send(result);
  }

  @Get('api/teams/:id')
  @UseGuards(AuthGuard)
  async getTeam(@Param('id') id: string, @Req() req: any, @Res() res: any) {
    const user = (req as any).user;
    const proto = String(req?.protocol || req?.raw?.protocol || (req?.headers?.['x-forwarded-proto'] ? String(req.headers['x-forwarded-proto']).split(',')[0].trim() : '') || 'http').toLowerCase();
    const host = String(req?.headers?.['x-forwarded-host'] || req?.headers?.host || '').split(',')[0].trim();
    const baseUrl = `${proto}://${host}`;
    const result = await this.teams.getTeam(Number(user.id), Number(id), baseUrl);
    return res.send(result);
  }

  @Post('api/teams/:id/invites')
  @UseGuards(AuthGuard)
  async createInvite(@Param('id') id: string, @Body() body: any, @Req() req: any, @Res() res: any) {
    const user = (req as any).user;
    const proto = String(req?.protocol || req?.raw?.protocol || (req?.headers?.['x-forwarded-proto'] ? String(req.headers['x-forwarded-proto']).split(',')[0].trim() : '') || 'http').toLowerCase();
    const host = String(req?.headers?.['x-forwarded-host'] || req?.headers?.host || '').split(',')[0].trim();
    const baseUrl = `${proto}://${host}`;
    const result = await this.teams.createInvite(Number(user.id), user.email, Number(id), body?.email, baseUrl);
    return res.status(201).send(result);
  }

  @Delete('api/teams/:id/invites/:inviteId')
  @UseGuards(AuthGuard)
  async revokeInvite(@Param('id') id: string, @Param('inviteId') inviteId: string, @Req() req: any, @Res() res: any) {
    const user = (req as any).user;
    const result = await this.teams.revokeInvite(Number(user.id), Number(id), Number(inviteId));
    return res.send(result);
  }
}