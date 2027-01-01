import { All, Controller, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { legacyApp } from '../../legacy.js';

@Controller()
export class FallbackController {
  @All('*')
  handle(@Req() req: Request, @Res() res: Response) {
    if (typeof legacyApp === 'function') {
      legacyApp(req, res, (err: any) => {
        if (err) res.status(500).json({ error: 'خطای داخلی سرور.' });
      });
      return;
    }
    res.status(404).json({ error: 'Not found' });
  }
}