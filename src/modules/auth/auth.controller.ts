import { Body, Controller, Get, Post, Req, Res } from '@nestjs/common';
import { AuthService } from './auth.service.js';

function isSecure(req: any): boolean {
  const proto = String(req?.protocol || req?.raw?.protocol || '').toLowerCase();
  const forwarded = String(req?.headers?.['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return proto === 'https' || forwarded === 'https' || !!req?.raw?.socket?.encrypted;
}

@Controller('api/auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  async register(@Body() body: any, @Req() req: any, @Res() res: any) {
    try {
      const user = await this.auth.register(body?.name, body?.email, body?.password);
      const { token } = await this.auth.login(body?.email, body?.password);
      this.setCookie(req, res, token);
      return res.status(201).send({ user });
    } catch (e: any) {
      const msg = String(e?.message || '');
      if (msg === 'duplicate') return res.status(409).send({ error: 'این ایمیل قبلاً ثبت شده است.', fields: { email: 'این ایمیل قبلاً ثبت شده است.' } });
      if (msg === 'bad email') return res.status(400).send({ error: 'ایمیل معتبر نیست.', fields: { email: 'ایمیل معتبر نیست.' } });
      if (msg === 'short password') return res.status(400).send({ error: 'رمز کوتاه است.', fields: { password: 'رمز عبور باید حداقل ۸ کاراکتر باشد.' } });
      return res.status(400).send({ error: 'ورودی نامعتبر است.' });
    }
  }

  @Post('login')
  async login(@Body() body: any, @Req() req: any, @Res() res: any) {
    try {
      const { token, user } = await this.auth.login(body?.email, body?.password);
      this.setCookie(req, res, token);
      return res.status(200).send({ user });
    } catch {
      return res.status(401).send({ error: 'ایمیل یا رمز عبور درست نیست.' });
    }
  }

  @Post('logout')
  async logout(@Req() req: any, @Res() res: any) {
    const token = this.cookieToken(req);
    await this.auth.logout(token);
    this.clearCookie(req, res);
    return res.status(200).send({ ok: true });
  }

  @Get('me')
  async me(@Req() req: any, @Res() res: any) {
    const user = await this.auth.sessionUser(this.cookieToken(req));
    if (!user) return res.status(401).send({ error: 'برای ادامه باید وارد حساب خود شوید.' });
    return res.send({ user });
  }

  private cookieToken(req: any) {
    const m = /(?:^|;\s*)af_session=([^;]+)/.exec(req.headers.cookie || '');
    return m ? decodeURIComponent(m[1]) : '';
  }

  private setCookie(req: any, res: any, token: string) {
    const parts = [`af_session=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${30 * 24 * 60 * 60}`];
    if (isSecure(req)) parts.push('Secure');
    res.header('Set-Cookie', parts.join('; '));
  }

  private clearCookie(req: any, res: any) {
    const parts = ['af_session=', 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
    if (isSecure(req)) parts.push('Secure');
    res.header('Set-Cookie', parts.join('; '));
  }
}