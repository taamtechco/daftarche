import { Body, Controller, Delete, Get, Param, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { SpacesService } from './spaces.service.js';
import { ApiError } from '../../common/api-error.js';
import { TeamsService } from './teams.service.js';
import { AuthGuard } from '../../common/guards/auth.guard.js';

@Controller()
export class SpacesController {
  constructor(private readonly spaces: SpacesService, private readonly teams: TeamsService) {}

  @Get('api/bootstrap')
  @UseGuards(AuthGuard)
  async bootstrap(@Req() req: Request, @Res() res: Response) {
    const user = (req as any).user;
    const spaces = await this.teams.listSpaces(Number(user.id));
    const pending = await this.teams.pendingInvitesForUser(user);
    return res.json({ user: { id: Number(user.id), name: user.name, email: user.email, created_at: user.created_at }, spaces, pending_invites: pending });
  }

  @Get('api/invites/:token')
  async invitePreview(@Param('token') token: string, @Res() res: Response) {
    const invite = await this.teams.inviteByToken(token);
    if (!invite) throw new ApiError(404, 'دعوت‌نامه پیدا نشد.');
    const blocked = this.teams.inviteBlockReason(invite);
    if (blocked) throw new ApiError(blocked.status, blocked.message);
    return res.json({ team_name: invite.team_name, email: invite.email, invited_by_name: invite.invited_by_name, expires_at: new Date(Number(invite.expires_at)).toISOString() });
  }

  @Post('api/invites/:token/accept')
  @UseGuards(AuthGuard)
  async acceptInvite(@Param('token') token: string, @Req() req: Request, @Res() res: Response) {
    const user = (req as any).user;
    const result = await this.teams.acceptInvite(Number(user.id), user.email, token);
    return res.status(200).json(result);
  }

  @Post('api/teams')
  @UseGuards(AuthGuard)
  async createTeam(@Body() body: any, @Req() req: Request, @Res() res: Response) {
    const user = (req as any).user;
    const result = await this.teams.createTeam(Number(user.id), body?.name);
    return res.status(201).json(result);
  }

  @Get('api/teams/:id')
  @UseGuards(AuthGuard)
  async getTeam(@Param('id') id: string, @Req() req: Request, @Res() res: Response) {
    const user = (req as any).user;
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const result = await this.teams.getTeam(Number(user.id), Number(id), baseUrl);
    return res.json(result);
  }

  @Post('api/teams/:id/invites')
  @UseGuards(AuthGuard)
  async createInvite(@Param('id') id: string, @Body() body: any, @Req() req: Request, @Res() res: Response) {
    const user = (req as any).user;
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const result = await this.teams.createInvite(Number(user.id), user.email, Number(id), body?.email, baseUrl);
    return res.status(201).json(result);
  }

  @Delete('api/teams/:id/invites/:inviteId')
  @UseGuards(AuthGuard)
  async revokeInvite(@Param('id') id: string, @Param('inviteId') inviteId: string, @Req() req: Request, @Res() res: Response) {
    const user = (req as any).user;
    const result = await this.teams.revokeInvite(Number(user.id), Number(id), Number(inviteId));
    return res.json(result);
  }
}