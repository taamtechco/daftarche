import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import { Response } from 'express';
import { ApiError } from '../api-error.js';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: any, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const req = host.switchToHttp().getRequest<any>();
    if (exception instanceof HttpException && exception.getStatus() === 401 && String(req?.path || '').startsWith('/api/v1')) {
      res.setHeader('WWW-Authenticate', 'Bearer');
    }
    if (exception instanceof ApiError) {
      return res.status(exception.status).json({ error: exception.message, ...(exception.fields ? { fields: exception.fields } : {}) });
    }
    if (exception instanceof HttpException) {
      if (exception.getStatus() === 401 && String(req?.path || '').startsWith('/api/v1')) res.setHeader('WWW-Authenticate', 'Bearer');
      const status = exception.getStatus();
      const resp = exception.getResponse();
      return res.status(status).json(typeof resp === 'string' ? { error: resp } : resp);
    }
    return res.status(500).json({ error: 'خطای داخلی سرور.' });
  }
}