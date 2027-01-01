import { Body, Controller, Get, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service.js';

@Controller('api/auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  async register(@Body() body: any, @Req() req: Request, @Res() res: Response) {
    try {
      const user = await this.auth.register(body?.name, body?.email, body?.password);
      const { token } = await this.auth.login(body?.email, body?.password);
      this.setCookie(req, res, token);
      return res.status(201).json({ user });
    } catch (e: any) {
      const msg = String(e?.message || '');
      if (msg === 'duplicate') return res.status(409).json({ error: 'این ایمیل قبلاً ثبت شده است.', fields: { email: 'این ایمیل قبلاً ثبت شده است.' } });
      if (msg === 'bad email') return res.status(400).json({ error: 'ایمیل معتبر نیست.', fields: { email: 'ایمیل معتبر نیست.' } });
      if (msg === 'short password') return res.status(400).json({ error: 'رمز کوتاه است.', fields: { password: 'رمز عبور باید حداقل ۸ کاراکتر باشد.' } });
      return res.status(400).json({ error: 'ورودی نامعتبر است.' });
    }
  }

  @Post('login')
  async login(@Body() body: any, @Req() req: Request, @Res() res: Response) {
    try {
      const { token, user } = await this.auth.login(body?.email, body?.password);
      this.setCookie(req, res, token);
      return res.status(200).json({ user });
    } catch {
      return res.status(401).json({ error: 'ایمیل یا رمز عبور درست نیست.' });
    }
  }

  @Post('logout')
  async logout(@Req() req: Request, @Res() res: Response) {
    const token = this.cookieToken(req);
    await this.auth.logout(token);
    this.clearCookie(req, res);
    return res.status(200).json({ ok: true });
  }

  @Get('me')
  async me(@Req() req: Request, @Res() res: Response) {
    const user = await this.auth.sessionUser(this.cookieToken(req));
    if (!user) return res.status(401).json({ error: 'برای ادامه باید وارد حساب خود شوید.' });
    return res.json({ user });
  }

  private cookieToken(req: Request) {
    const m = /(?:^|;\s*)af_session=([^;]+)/.exec(req.headers.cookie || '');
    return m ? decodeURIComponent(m[1]) : '';
  }

  private setCookie(req: Request, res: Response, token: string) {
    const parts = [`af_session=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${30 * 24 * 60 * 60}`];
    if (req.secure) parts.push('Secure');
    res.setHeader('Set-Cookie', parts.join('; '));
  }

  private clearCookie(req: Request, res: Response) {
    const parts = ['af_session=', 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
    if (req.secure) parts.push('Secure');
    res.setHeader('Set-Cookie', parts.join('; '));
  }
}