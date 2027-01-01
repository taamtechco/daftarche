import { Controller, Get, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import * as path from 'node:path';
import * as fs from 'node:fs';

const PUBLIC_DIR = path.join(process.cwd(), 'public');

@Controller()
export class StaticController {
  @Get('/')
  index(@Res() res: Response) { res.sendFile(path.join(PUBLIC_DIR, 'index.html')); }

  @Get('/invite/:token')
  invite(@Res() res: Response) { res.sendFile(path.join(PUBLIC_DIR, 'index.html')); }

  @Get('/download/daftarche-android.apk')
  apk(@Res() res: Response) {
    const apkPath = path.join(process.cwd(), 'mobile', 'daftarche-android-1.1.4.apk');
    if (!fs.existsSync(apkPath)) return res.status(404).type('text/plain').send('فایل برنامه پیدا نشد');
    res.type('application/vnd.android.package-archive');
    res.download(apkPath, 'daftarche-android-1.1.4.apk');
  }
}