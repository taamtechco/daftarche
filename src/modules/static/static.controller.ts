import { Controller, Get, Param, Req, Res } from '@nestjs/common';
import * as path from 'node:path';
import * as fs from 'node:fs';

const PUBLIC_DIR = path.join(process.cwd(), 'public');

@Controller()
export class StaticController {
  @Get('/')
  index(@Res() res: any) { return res.sendFile('index.html'); }

  @Get('/invite/:token')
  invite(@Res() res: any) { return res.sendFile('index.html'); }

  @Get('/download/daftarche-android.apk')
  apk(@Res() res: any) {
    const apkPath = path.join(process.cwd(), 'mobile', 'daftarche-android-1.1.4.apk');
    if (!fs.existsSync(apkPath)) return res.code(404).type('text/plain').send('فایل برنامه پیدا نشد');
    res.type('application/vnd.android.package-archive');
    return res.download(apkPath, 'daftarche-android-1.1.4.apk');
  }

  @Get('*')
  file(@Req() req: any, @Res() res: any) {
    const urlPath = String(req?.url || req?.raw?.url || '').split('?')[0];
    const rel = decodeURIComponent(urlPath).replace(/^\/+/, '');
    if (!rel || rel === 'index.html') return res.sendFile('index.html');
    const full = path.join(PUBLIC_DIR, rel);
    if (!full.startsWith(PUBLIC_DIR + path.sep)) return res.code(403).send({ error: 'Forbidden' });
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return res.code(404).send({ message: 'Not Found', statusCode: 404, error: 'Not Found' });
    return res.sendFile(rel);
  }
}